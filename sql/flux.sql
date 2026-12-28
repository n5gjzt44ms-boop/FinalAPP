-- Onglet Flux (demande de Benoit, 28/12/2026) : tout le monde peut publier un
-- depannage, un chantier, une astuce ou une question, avec photos et video.
--
-- Lecture : tous les comptes connectes. Ecriture : chacun en son nom.
-- Suppression : l'auteur, ou un gacheur (moderation).
-- Fichiers : stockage « ressources », dossier flux/<uid>/. Un plafond (350 Mo
-- pour tout le Flux) garde de la place pour les photos d'examen : l'offre
-- gratuite de Supabase s'arrete a 1 Go. Pour le changer : flux_place_libre().
-- Aucune donnee existante n'est modifiee. Rejouable.

CREATE TABLE IF NOT EXISTS public.publications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auteur_id  uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profils(id) ON DELETE CASCADE,
  categorie  text NOT NULL DEFAULT 'depannage' CHECK (categorie IN ('depannage','chantier','astuce','question')),
  texte      text NOT NULL DEFAULT '' CHECK (char_length(texte) <= 3000),
  -- [{t:'photo',p:chemin} | {t:'video',p:chemin,a:chemin de l'apercu}]
  medias     jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(medias) = 'array' AND jsonb_array_length(medias) <= 7),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (btrim(texte) <> '' OR jsonb_array_length(medias) > 0)
);
CREATE INDEX IF NOT EXISTS idx_publications_date ON public.publications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_publications_auteur ON public.publications (auteur_id);

CREATE TABLE IF NOT EXISTS public.publications_jaime (
  publication_id uuid NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  membre_id      uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profils(id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (publication_id, membre_id)
);
CREATE INDEX IF NOT EXISTS idx_pub_jaime_membre ON public.publications_jaime (membre_id);

CREATE TABLE IF NOT EXISTS public.publications_commentaires (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  auteur_id      uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profils(id) ON DELETE CASCADE,
  texte          text NOT NULL CHECK (btrim(texte) <> '' AND char_length(texte) <= 1000),
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pub_com_publication ON public.publications_commentaires (publication_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pub_com_auteur ON public.publications_commentaires (auteur_id);

ALTER TABLE public.publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publications_jaime ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publications_commentaires ENABLE ROW LEVEL SECURITY;

-- Droits : rien sans connexion, pas de modification, et la date est toujours
-- celle de la base (created_at n'est pas dans les colonnes autorisees)
REVOKE ALL ON public.publications, public.publications_jaime, public.publications_commentaires FROM anon, authenticated;
GRANT SELECT, DELETE ON public.publications, public.publications_jaime, public.publications_commentaires TO authenticated;
GRANT INSERT (auteur_id, categorie, texte, medias) ON public.publications TO authenticated;
GRANT INSERT (publication_id, membre_id) ON public.publications_jaime TO authenticated;
GRANT INSERT (publication_id, auteur_id, texte) ON public.publications_commentaires TO authenticated;

DROP POLICY IF EXISTS publications_lecture ON public.publications;
CREATE POLICY publications_lecture ON public.publications FOR SELECT TO authenticated USING (true);
-- Les fichiers d'une publication viennent forcement du dossier de son auteur
DROP POLICY IF EXISTS publications_creation ON public.publications;
CREATE POLICY publications_creation ON public.publications FOR INSERT TO authenticated
  WITH CHECK (auteur_id = (SELECT auth.uid()) AND NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(medias) m
    WHERE coalesce(m->>'t','') NOT IN ('photo','video')
       OR NOT starts_with(coalesce(m->>'p',''), 'flux/' || auth.uid()::text || '/')
       OR (m->>'a' IS NOT NULL AND NOT starts_with(m->>'a', 'flux/' || auth.uid()::text || '/'))));
DROP POLICY IF EXISTS publications_suppression ON public.publications;
CREATE POLICY publications_suppression ON public.publications FOR DELETE TO authenticated
  USING (auteur_id = (SELECT auth.uid()) OR (SELECT public.est_admin()));

DROP POLICY IF EXISTS pub_jaime_lecture ON public.publications_jaime;
CREATE POLICY pub_jaime_lecture ON public.publications_jaime FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS pub_jaime_creation ON public.publications_jaime;
CREATE POLICY pub_jaime_creation ON public.publications_jaime FOR INSERT TO authenticated
  WITH CHECK (membre_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS pub_jaime_suppression ON public.publications_jaime;
CREATE POLICY pub_jaime_suppression ON public.publications_jaime FOR DELETE TO authenticated
  USING (membre_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS pub_com_lecture ON public.publications_commentaires;
CREATE POLICY pub_com_lecture ON public.publications_commentaires FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS pub_com_creation ON public.publications_commentaires;
CREATE POLICY pub_com_creation ON public.publications_commentaires FOR INSERT TO authenticated
  WITH CHECK (auteur_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS pub_com_suppression ON public.publications_commentaires;
CREATE POLICY pub_com_suppression ON public.publications_commentaires FOR DELETE TO authenticated
  USING (auteur_id = (SELECT auth.uid()) OR (SELECT public.est_admin()));

-- Place restante pour le Flux
CREATE OR REPLACE FUNCTION public.flux_place_libre()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT coalesce(sum((metadata->>'size')::bigint), 0) < 350 * 1024 * 1024::bigint
  FROM storage.objects WHERE bucket_id = 'ressources' AND name LIKE 'flux/%'
$$;
REVOKE EXECUTE ON FUNCTION public.flux_place_libre() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.flux_place_libre() TO authenticated, service_role;

DROP POLICY IF EXISTS flux_depot ON storage.objects;
CREATE POLICY flux_depot ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ressources' AND (storage.foldername(name))[1] = 'flux'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text AND (SELECT public.flux_place_libre()));
DROP POLICY IF EXISTS flux_retrait ON storage.objects;
CREATE POLICY flux_retrait ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'ressources' AND (storage.foldername(name))[1] = 'flux'
    AND ((storage.foldername(name))[2] = (SELECT auth.uid())::text OR (SELECT public.est_admin())));

-- Verification : 5 lignes attendues, toutes a « ok »
SELECT 'tables protegees' AS controle, CASE WHEN count(*) = 3 THEN 'ok' ELSE 'NON' END AS etat
FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity
  AND relname IN ('publications','publications_jaime','publications_commentaires')
UNION ALL SELECT 'regles des tables', CASE WHEN count(*) = 9 THEN 'ok' ELSE 'NON' END
FROM pg_policies WHERE tablename IN ('publications','publications_jaime','publications_commentaires')
UNION ALL SELECT 'regles du stockage', CASE WHEN count(*) = 2 THEN 'ok' ELSE 'NON' END
FROM pg_policies WHERE schemaname = 'storage' AND policyname IN ('flux_depot','flux_retrait')
UNION ALL SELECT 'rien sans connexion', CASE WHEN NOT has_table_privilege('anon','public.publications','SELECT') THEN 'ok' ELSE 'NON' END
UNION ALL SELECT 'pas de modification', CASE WHEN NOT has_table_privilege('authenticated','public.publications','UPDATE') THEN 'ok' ELSE 'NON' END;
