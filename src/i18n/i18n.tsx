import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "fr";

const french: Record<string, string> = {
  Language: "Langue",
  English: "Anglais",
  French: "Français",
  "CareerOS overview": "Vue d’ensemble CareerOS",
  "Primary navigation": "Navigation principale",
  Overview: "Vue d’ensemble",
  Profile: "Profil",
  Jobs: "Offres",
  Resumes: "CV",
  Applications: "Candidatures",
  Analytics: "Analyses",
  "Signed in": "Connecté",
  "Sign out": "Se déconnecter",
  "Your career workspace": "Votre espace carrière",
  "Private session": "Session privée",
  "Continue to your workspace": "Continuer vers votre espace",
  "Private by design": "Confidentiel par conception",
  "Build your next move on verified facts.":
    "Construisez votre prochaine étape à partir de faits vérifiés.",
  "Sign in to manage your profile, opportunities and applications. CareerOS never submits or sends anything without your explicit approval.":
    "Connectez-vous pour gérer votre profil, vos opportunités et vos candidatures. CareerOS n’envoie ni ne soumet jamais rien sans votre accord explicite.",
  "Opening secure sign in…": "Ouverture de la connexion sécurisée…",
  "Sign in securely": "Se connecter en toute sécurité",
  "Sign in is temporarily unavailable.":
    "La connexion est temporairement indisponible.",
  "CareerOS principles": "Principes de CareerOS",
  "Your workspace": "Votre espace",
  "Clear evidence. Human decisions.":
    "Des preuves claires. Des décisions humaines.",
  "Profile facts stay traceable to their source.":
    "Les faits du profil restent traçables jusqu’à leur source.",
  "Private records remain scoped to your account.":
    "Les données privées restent limitées à votre compte.",
  "External actions always wait for your approval.":
    "Les actions externes attendent toujours votre accord.",
  "Sign in could not be completed": "La connexion n’a pas pu être finalisée",
  "The authorization response was rejected. Please start again.":
    "La réponse d’autorisation a été refusée. Veuillez recommencer.",
  "Return to sign in": "Retour à la connexion",
  "Completing secure sign in…": "Finalisation de la connexion sécurisée…",
  "Welcome to your career workspace.": "Bienvenue dans votre espace carrière.",
  "Start with a verified profile, then move through each application with control.":
    "Commencez par un profil vérifié, puis avancez dans chaque candidature en gardant le contrôle.",
  "Build your profile": "Construire votre profil",
  "Capture experience, education and skills with clear provenance.":
    "Renseignez vos expériences, formations et compétences avec une provenance claire.",
  "Track opportunities": "Suivre les opportunités",
  "Keep the roles you care about in one deliberate pipeline.":
    "Regroupez les postes qui vous intéressent dans un suivi structuré.",
  "Stay in control": "Garder le contrôle",
  "Review every artifact and approve every external action.":
    "Vérifiez chaque document et approuvez chaque action externe.",
  "Protected workspace": "Espace protégé",
  "Page not found": "Page introuvable",
  "Return to CareerOS": "Retour à CareerOS",
  "Restoring your secure session…": "Restauration de votre session sécurisée…",
  "Session unavailable": "Session indisponible",
  "CareerOS could not restore your session. No private workspace data was loaded.":
    "CareerOS n’a pas pu restaurer votre session. Aucune donnée privée de l’espace n’a été chargée.",
  "Grounded resume versions will appear here.":
    "Les versions de CV fondées sur vos faits apparaîtront ici.",

  "Recommendations detected": "Recommandations détectées",
  "Opportunities saved": "Opportunités enregistrées",
  "Applications submitted": "Candidatures envoyées",
  Interviews: "Entretiens",
  "Offers received": "Offres reçues",
  "Offers accepted": "Offres acceptées",
  Unavailable: "Indisponible",
  "Milestones recorded for your account during this period.":
    "Étapes enregistrées pour votre compte pendant cette période.",
  "No milestone counts are available for this period.":
    "Aucun décompte d’étape n’est disponible pour cette période.",
  Milestones: "Étapes",
  "Resumes validated": "CV validés",
  "Waiting for resume validation events.":
    "En attente des événements de validation de CV.",
  "Observed conversions": "Conversions observées",
  "Each rate follows the same applications between stages in the selected period.":
    "Chaque taux suit les mêmes candidatures entre les étapes de la période sélectionnée.",
  "Reached next stage": "Étape suivante atteinte",
  "Starting cohort": "Cohorte de départ",
  "Track your job search activity from recommendations to offers.":
    "Suivez votre recherche d’emploi, des recommandations jusqu’aux offres.",
  "From (UTC)": "Du (UTC)",
  "Through (UTC)": "Au (UTC)",
  "Apply period": "Appliquer la période",
  "Enter a valid start and end date in chronological order.":
    "Saisissez des dates de début et de fin valides dans l’ordre chronologique.",
  "Loading analytics…": "Chargement des analyses…",
  "Analytics access is unavailable for this session.":
    "L’accès aux analyses est indisponible pour cette session.",
  "Analytics is temporarily unavailable.":
    "Les analyses sont temporairement indisponibles.",
  "Try again": "Réessayer",

  "Access to this opportunity was denied.":
    "L’accès à cette opportunité a été refusé.",
  "This opportunity could not be found.": "Cette opportunité est introuvable.",
  "Opportunities could not be loaded. Try again shortly.":
    "Les opportunités n’ont pas pu être chargées. Réessayez dans un instant.",
  "Loading opportunities…": "Chargement des opportunités…",
  Recommendations: "Recommandations",
  "Browse catalog": "Parcourir le catalogue",
  "Opportunity pages": "Pages d’opportunités",
  Previous: "Précédent",
  "Page {{page}}": "Page {{page}}",
  Next: "Suivant",
  "Verified full text": "Texte intégral vérifié",
  "External to verify": "Source externe à vérifier",
  "No recommendations on this page.": "Aucune recommandation sur cette page.",
  "Score unavailable": "Score indisponible",
  "{{score}}% match": "Correspondance de {{score}} %",
  "Job catalog": "Catalogue d’offres",
  "No opportunities on this page.": "Aucune opportunité sur cette page.",
  Active: "Active",
  Saved: "Enregistrée",
  Ignored: "Ignorée",
  Expired: "Expirée",
  Applied: "Candidature envoyée",
  "Version {{version}} · {{status}}": "Version {{version}} · {{status}}",
  Opportunity: "Opportunité",
  "Full description unavailable.": "Description complète indisponible.",
  "View source": "Voir la source",
  "Stated by the source": "Déclaré par la source",
  Inferred: "Déduit",
  "Unknown fields": "Champs inconnus",
  "None recorded": "Aucun élément enregistré",
  "Track application for this offer": "Suivre une candidature pour cette offre",
  "Match explanation": "Explication de la correspondance",
  "No match explanation for this version yet.":
    "Aucune explication de correspondance pour cette version.",
  "Verify or manually import the full offer before creating a resume.":
    "Vérifiez ou importez manuellement l’offre complète avant de créer un CV.",
  "Meets your current search criteria.":
    "Correspond à vos critères de recherche actuels.",
  "Your automatic search is paused.":
    "Votre recherche automatique est en pause.",
  "You marked this opportunity as ignored.":
    "Vous avez marqué cette opportunité comme ignorée.",
  "This opportunity has expired.": "Cette opportunité a expiré.",
  "You already applied to this opportunity.":
    "Vous avez déjà postulé à cette opportunité.",
  "This opportunity is outside the current matching window.":
    "Cette opportunité se situe hors de la période de correspondance actuelle.",
  "This opportunity matches one of your exclusions.":
    "Cette opportunité correspond à l’une de vos exclusions.",
  "This opportunity falls outside your search criteria.":
    "Cette opportunité ne correspond pas à vos critères de recherche.",
  "Some search criteria could not be verified.":
    "Certains critères de recherche n’ont pas pu être vérifiés.",
  "A confirmed conflict blocks eligibility.":
    "Un conflit confirmé bloque l’éligibilité.",
  "There is insufficient evidence to calculate a score.":
    "Les preuves sont insuffisantes pour calculer un score.",
  "The source has not provided verified full text.":
    "La source n’a pas fourni de texte intégral vérifié.",
  "The score falls below your recommendation threshold.":
    "Le score est inférieur à votre seuil de recommandation.",
  Satisfied: "Satisfait",
  "Partially satisfied": "Partiellement satisfait",
  Missing: "Manquant",
  Unknown: "Inconnu",
  "Some requirements lack confirmed profile evidence.":
    "Certaines exigences ne disposent pas de preuves confirmées dans le profil.",
  "No verified requirements are available.":
    "Aucune exigence vérifiée n’est disponible.",
  "The external source still requires verification.":
    "La source externe doit encore être vérifiée.",
  "The profile value needs confirmation.":
    "La valeur du profil doit être confirmée.",
  "Profile confirms {{value}}.": "Le profil confirme {{value}}.",
  "Required {{required}}. {{confirmed}}":
    "Exigence : {{required}}. {{confirmed}}",
  "No confirmed profile level.": "Aucun niveau de profil confirmé.",
  "Confirmed profile level {{level}}.":
    "Niveau de profil confirmé : {{level}}.",
  "Required level {{level}}. {{confirmed}}":
    "Niveau requis : {{level}}. {{confirmed}}",
  "{{assessed}} of {{total}} requirements assessed. Earned {{earned}} of {{weight}} assessed weight.":
    "{{assessed}} exigences évaluées sur {{total}}. {{earned}} points obtenus sur {{weight}} évalués.",
  "Unknown requirements are excluded from the score.":
    "Les exigences inconnues sont exclues du score.",
  "Possible score after resolving unknowns: {{minimum}}–{{maximum}}%.":
    "Score possible après résolution des inconnues : {{minimum}}–{{maximum}} %.",
  "Hard eligibility conflict": "Conflit d’éligibilité majeur",
  "Weight {{weight}}. Excluded from the score.":
    "Poids {{weight}}. Exclu du score.",
  "Weight {{weight}}. Contribution {{contribution}}.":
    "Poids {{weight}}. Contribution {{contribution}}.",
  "1 month of experience": "1 mois d’expérience",
  "{{count}} months of experience": "{{count}} mois d’expérience",
  "level {{level}}/5": "niveau {{level}}/5",

  "Loading your profile…": "Chargement de votre profil…",
  "We are retrieving only the facts owned by your account.":
    "Nous récupérons uniquement les faits appartenant à votre compte.",
  "Access required": "Accès requis",
  "Your profile could not be opened.": "Votre profil n’a pas pu être ouvert.",
  "Your session does not currently allow access to profile data.":
    "Votre session ne permet pas actuellement d’accéder aux données du profil.",
  "Temporary issue": "Problème temporaire",
  "Your profile is unavailable.": "Votre profil est indisponible.",
  "No changes were made. Try loading it again.":
    "Aucune modification n’a été effectuée. Essayez de le recharger.",
  "Profile fact saved.": "Fait du profil enregistré.",
  "Automatic search criteria saved.":
    "Critères de recherche automatique enregistrés.",
  "Automatic search resumed.": "Recherche automatique reprise.",
  "Automatic search paused.": "Recherche automatique mise en pause.",
  "Verified profile": "Profil vérifié",
  "Build your professional evidence.":
    "Construisez vos preuves professionnelles.",
  "Add only facts you can stand behind. Direct entries are recorded as user-confirmed and remain traceable to their source.":
    "Ajoutez uniquement des faits que vous pouvez attester. Les saisies directes sont enregistrées comme confirmées par l’utilisateur et restent traçables jusqu’à leur source.",
  "Profile progress": "Progression du profil",
  "saved fact": "fait enregistré",
  "saved facts": "faits enregistrés",
  "Your evidence": "Vos preuves",
  "Saved facts": "Faits enregistrés",
  "Start with one fact.": "Commencez par un fait.",
  "Add an experience, education item or skill to begin.":
    "Ajoutez une expérience, une formation ou une compétence pour commencer.",
  Experience: "Expérience",
  Education: "Formation",
  Skill: "Compétence",
  "Self-declared skill": "Compétence autodéclarée",
  "{{level}} · self-declared": "{{level}} · autodéclaré",
  Confirmed: "Confirmé",
  "Needs confirmation": "À confirmer",
  Edit: "Modifier",
  "Review the search criteria.": "Vérifiez les critères de recherche.",
  "The service rejected these search criteria.":
    "Le service a refusé ces critères de recherche.",
  "The automatic search could not be updated.":
    "La recherche automatique n’a pas pu être mise à jour.",
  "The automatic search state could not be updated.":
    "L’état de la recherche automatique n’a pas pu être mis à jour.",
  "Daily discovery": "Découverte quotidienne",
  "Automatic opportunity search": "Recherche automatique d’opportunités",
  "Not active · default schedule shown below":
    "Inactive · planning par défaut affiché ci-dessous",
  "{{state}} · criteria version {{version}}":
    "{{state}} · version des critères {{version}}",
  Paused: "En pause",
  "Pause search": "Mettre en pause",
  "Resume search": "Reprendre la recherche",
  "Role, skill, experience, location, work-preference and criteria changes request rematching. Contact and presentation changes do not.":
    "Les modifications de poste, compétence, expérience, lieu, préférence de travail et critères relancent la correspondance. Les modifications de contact et de présentation ne la relancent pas.",
  "Role hints": "Intitulés indicatifs",
  "Career direction (optional)": "Projet professionnel (facultatif)",
  "Describe a sector, career change or objective":
    "Décris un secteur, une reconversion ou un objectif",
  "Suggest preferences and evidence": "Suggérer des préférences et des faits",
  "Looking for suggestions…": "Recherche de suggestions…",
  "No suggestions found.": "Aucune suggestion trouvée.",
  "Suggestions are unavailable. You can still save the search.":
    "Les suggestions sont indisponibles. Tu peux enregistrer la recherche.",
  "Target role": "Poste visé",
  "Target sector": "Secteur visé",
  "Career objective": "Objectif professionnel",
  "Work preference": "Préférence de travail",
  Achievement: "Réalisation",
  Responsibility: "Responsabilité",
  "Domain knowledge": "Connaissance d’un domaine",
  Constraint: "Contrainte",
  "Keep preference": "Retenir la préférence",
  "Approved role families": "Familles de postes retenues",
  "Suggest roles from your saved profile":
    "Suggérer des postes à partir du profil enregistré",
  "No role families could be suggested from your saved profile.":
    "Aucune famille de postes n’a pu être suggérée à partir du profil enregistré.",
  "Role suggestions are unavailable. You can still add your own.":
    "Les suggestions d’intitulés sont indisponibles. Tu peux saisir les tiens.",
  "Keep {{role}}": "Retenir {{role}}",
  "The title reflects a role family in your career direction.":
    "L’intitulé correspond à une famille de postes de ton projet professionnel.",
  "Alignment with your career direction is unverified.":
    "L’alignement avec ton projet professionnel reste à vérifier.",
  "Confirm as profile evidence": "Confirmer comme fait du profil",
  Remove: "Retirer",
  "Hybrid cadence (optional)": "Rythme hybride (facultatif)",
  "Cadence unit": "Unité du rythme",
  "Minimum remote days per week": "Minimum de jours en télétravail par semaine",
  "Maximum on-site days per month": "Maximum de jours sur site par mois",
  "Number of days": "Nombre de jours",
  "Cadence strength": "Importance du rythme",
  Preferred: "Souhaité",
  Required: "Obligatoire",
  "Required hybrid cadence is incompatible.":
    "Le rythme hybride exigé est incompatible.",
  "Hybrid cadence to verify.": "Rythme hybride à vérifier.",
  "Hybrid cadence matches your preference.":
    "Le rythme hybride correspond à ta préférence.",
  "Hybrid cadence differs from your preference.":
    "Le rythme hybride diffère de ta préférence.",
  "Comma separated": "Séparés par des virgules",
  Locations: "Lieux",
  "Remote policy": "Politique de télétravail",
  Any: "Indifférent",
  Remote: "À distance",
  Hybrid: "Hybride",
  "On-site": "Sur site",
  "Contract types": "Types de contrat",
  Exclusions: "Exclusions",
  "Optional, comma separated": "Facultatif, séparé par des virgules",
  "Minimum recommendation score": "Score minimal de recommandation",
  Timezone: "Fuseau horaire",
  "Daily start": "Début quotidien",
  "Daily end": "Fin quotidienne",
  "Saving…": "Enregistrement…",
  "Activate search": "Activer la recherche",
  "Save criteria": "Enregistrer les critères",
  "Review the highlighted values.": "Vérifiez les valeurs signalées.",
  "The service rejected these values. Review the form and try again.":
    "Le service a refusé ces valeurs. Vérifiez le formulaire et réessayez.",
  "This fact could not be saved. No changes were made.":
    "Ce fait n’a pas pu être enregistré. Aucune modification n’a été effectuée.",
  "Add evidence": "Ajouter une preuve",
  "Correct evidence": "Corriger une preuve",
  "Add a profile fact": "Ajouter un fait au profil",
  "Edit {{title}}": "Modifier {{title}}",
  "Fact type": "Type de fait",
  "Role title": "Intitulé du poste",
  Employer: "Employeur",
  Description: "Description",
  Optional: "Facultatif",
  Institution: "Établissement",
  Qualification: "Diplôme",
  "Field of study": "Domaine d’études",
  "Skill name": "Nom de la compétence",
  "Self-declared level": "Niveau autodéclaré",
  "Not specified": "Non précisé",
  Beginner: "Débutant",
  Intermediate: "Intermédiaire",
  Advanced: "Avancé",
  Expert: "Expert",
  "Start date": "Date de début",
  "End date": "Date de fin",
  "This is current": "En cours actuellement",
  "Add fact": "Ajouter le fait",
  "Save changes": "Enregistrer les modifications",
  Cancel: "Annuler",

  "Resume access was denied.": "L’accès au CV a été refusé.",
  "This resume or recommendation is unavailable to you.":
    "Ce CV ou cette recommandation ne vous est pas accessible.",
  "The selected resume or its sources could not be validated.":
    "Le CV sélectionné ou ses sources n’ont pas pu être validés.",
  "The source facts or recommendation changed. Refresh your recommendations.":
    "Les faits sources ou la recommandation ont changé. Actualisez vos recommandations.",
  "This recommendation is no longer eligible.":
    "Cette recommandation n’est plus éligible.",
  "Confirm the missing profile facts before creating a resume.":
    "Confirmez les faits manquants du profil avant de créer un CV.",
  "The resume service is unavailable. You can retry.":
    "Le service de CV est indisponible. Vous pouvez réessayer.",
  "Refresh recommendations": "Actualiser les recommandations",
  "Review profile facts": "Vérifier les faits du profil",
  "Creating resume…": "Création du CV…",
  "Create resume": "Créer un CV",
  "Loading resume preview…": "Chargement de l’aperçu du CV…",
  "Retry preview": "Réessayer l’aperçu",
  "Review resume version {{version}}": "Vérifier la version {{version}} du CV",
  "A source fact changed.": "Un fait source a changé.",
  "to create an updated version.": "pour créer une version à jour.",
  "A source fact changed. {{refresh}} to create an updated version.":
    "Un fait source a changé. {{refresh}} pour créer une version à jour.",
  "Facts to confirm": "Faits à confirmer",
  "Resume PDF preview": "Aperçu du CV au format PDF",
  "Download preview": "Télécharger l’aperçu",
  "This version is approved for a package.":
    "Cette version est approuvée pour un dossier.",
  "This version has a historical approval.":
    "Cette version possède une approbation historique.",
  "Use this PDF in an application": "Utiliser ce PDF dans une candidature",
  "I reviewed this PDF and approve this version for an application package.":
    "J’ai vérifié ce PDF et j’approuve cette version pour un dossier de candidature.",
  "Approving…": "Approbation…",
  "Approve this version": "Approuver cette version",
  "Generating…": "Génération…",
  "Regenerate resume": "Régénérer le CV",
  "Back to recommendations": "Retour aux recommandations",
  "No text could be extracted from this PDF.":
    "Aucun texte n’a pu être extrait de ce PDF.",
  "The PDF could not be read.": "Le PDF n’a pas pu être lu.",
  "The PDF exceeds the extraction limits.":
    "Le PDF dépasse les limites d’extraction.",
  "Verify the full offer before comparing it with this PDF.":
    "Vérifiez l’offre complète avant de la comparer à ce PDF.",
  "The offer version changed. Refresh your recommendations.":
    "La version de l’offre a changé. Actualisez vos recommandations.",
  "No source-verified requirements are available for this offer.":
    "Aucune exigence vérifiée par la source n’est disponible pour cette offre.",
  Passed: "Réussi",
  "Needs attention": "À vérifier",
  "Does not apply": "Non applicable",
  "Eligibility error": "Erreur d’éligibilité",
  Warning: "Avertissement",
  "Requirement met": "Exigence satisfaite",
  "ATS report access was denied.": "L’accès au rapport ATS a été refusé.",
  "The PDF or offer evidence is unavailable to you.":
    "Le PDF ou les preuves de l’offre ne vous sont pas accessibles.",
  "The ATS report could not be loaded. You can retry.":
    "Le rapport ATS n’a pas pu être chargé. Vous pouvez réessayer.",
  "Inconclusive. {{reason}}": "Non concluant. {{reason}}",
  "{{score}}/100 CareerOS technical score":
    "Score technique CareerOS : {{score}}/100",
  "PDF structure and readability · {{version}}":
    "Structure et lisibilité du PDF · {{version}}",
  "{{status}} · {{rule}}": "{{status}} · {{rule}}",
  "Document scope": "Ensemble du document",
  "Extracted line {{line}}": "Ligne extraite {{line}}",
  "Some offer requirements could not be verified.":
    "Certaines exigences de l’offre n’ont pas pu être vérifiées.",
  "Wording comparison · {{version}}":
    "Comparaison des formulations · {{version}}",
  Mentioned: "Mentionné",
  "Not mentioned": "Non mentionné",
  "PDF line {{line}}": "Ligne PDF {{line}}",
  "Refresh your recommendations to check qualifications against current profile facts.":
    "Actualisez vos recommandations pour vérifier les qualifications par rapport aux faits actuels du profil.",
  "Qualification evidence is unavailable for this version.":
    "Les preuves de qualification sont indisponibles pour cette version.",
  "No explicit qualification minimum was available to check.":
    "Aucun minimum de qualification explicite n’était disponible à vérifier.",
  "Required {{value}}.": "Exigence : {{value}}.",
  "Profile value needs confirmation.":
    "La valeur du profil doit être confirmée.",
  "This shortfall may affect eligibility.":
    "Cet écart peut affecter l’éligibilité.",
  "ATS assessment": "Évaluation ATS",
  "CareerOS checks the PDF and available offer evidence. Employers decide eligibility and interview outcomes.":
    "CareerOS vérifie le PDF et les preuves disponibles de l’offre. Les employeurs décident de l’éligibilité et des suites données aux entretiens.",
  "Document structure": "Structure du document",
  "Offer wording": "Formulations de l’offre",
  "Qualifications against the offer": "Qualifications par rapport à l’offre",
  "Checking the PDF and offer evidence…":
    "Vérification du PDF et des preuves de l’offre…",
  "Run ATS checks again": "Relancer les vérifications ATS",
  "Run ATS checks": "Lancer les vérifications ATS",

  Draft: "Brouillon",
  "Ready for approval": "Prête à approuver",
  Submitted: "Envoyée",
  Acknowledged: "Réception confirmée",
  Interview: "Entretien",
  Offer: "Offre",
  Rejected: "Refusée",
  Withdrawn: "Retirée",
  Archived: "Archivée",
  "Access to these applications is unavailable for this account.":
    "L’accès à ces candidatures est indisponible pour ce compte.",
  "This application or approval is unavailable.":
    "Cette candidature ou approbation est indisponible.",
  "An active application already exists for this opportunity.":
    "Une candidature active existe déjà pour cette opportunité.",
  "Review and approve the current resume PDF before approving the package.":
    "Vérifiez et approuvez le PDF actuel du CV avant d’approuver le dossier.",
  "The resume PDF and the pinned offer no longer match. Open the latest review.":
    "Le PDF du CV et l’offre épinglée ne correspondent plus. Ouvrez la dernière vérification.",
  "The current application status no longer allows approval.":
    "L’état actuel de la candidature ne permet plus l’approbation.",
  "This status change is no longer available. Refresh the application and try again.":
    "Ce changement d’état n’est plus disponible. Actualisez la candidature et réessayez.",
  "A newer status change exists. Refresh the history before correcting it.":
    "Un changement d’état plus récent existe. Actualisez l’historique avant de le corriger.",
  "This page is unavailable. Reopen the application list.":
    "Cette page est indisponible. Rouvrez la liste des candidatures.",
  "The application request could not be completed. Try again.":
    "La demande concernant la candidature n’a pas pu aboutir. Réessayez.",
  "Application {{id}}": "Candidature {{id}}",
  "Application scope": "Périmètre des candidatures",
  "All applications": "Toutes les candidatures",
  "Open the selected offer": "Ouvrir l’offre sélectionnée",
  "Browse opportunities": "Parcourir les opportunités",
  "Choose an application for resume version {{version}} or create a draft.":
    "Choisissez une candidature pour la version {{version}} du CV ou créez un brouillon.",
  "Loading applications…": "Chargement des candidatures…",
  Retry: "Réessayer",
  "No applications here yet.": "Aucune candidature ici pour le moment.",
  "Application pipeline": "Suivi des candidatures",
  "Created {{date}}": "Créée le {{date}}",
  "Application pages": "Pages de candidatures",
  "Previous page": "Page précédente",
  "Next page": "Page suivante",
  "Track this opportunity": "Suivre cette opportunité",
  "I want a separate application for this opportunity":
    "Je souhaite une candidature distincte pour cette opportunité",
  "Creating draft…": "Création du brouillon…",
  "Create application draft": "Créer un brouillon de candidature",
  Application: "Candidature",
  "This application is unavailable.": "Cette candidature est indisponible.",
  "Reading approval receipt…": "Lecture du reçu d’approbation…",
  "Package approval recorded.": "Approbation du dossier enregistrée.",
  "Approved resume version {{version}}": "Version {{version}} du CV approuvée",
  "Checking the selected PDF…": "Vérification du PDF sélectionné…",
  "The selected resume could not be reviewed.":
    "Le CV sélectionné n’a pas pu être vérifié.",
  "I approve this exact PDF and the pinned offer for my application":
    "J’approuve ce PDF exact et l’offre épinglée pour ma candidature",
  "Approve application package": "Approuver le dossier de candidature",
  "Choose a current approved PDF for this exact offer before approving the package.":
    "Choisissez un PDF actuel et approuvé pour cette offre exacte avant d’approuver le dossier.",
  "Application navigation": "Navigation des candidatures",
  "Loading application…": "Chargement de la candidature…",
  "View pinned offer": "Voir l’offre épinglée",
  "Application package": "Dossier de candidature",
  "Package approval records your decision. Submit through the employer’s channel and record the submission separately.":
    "L’approbation du dossier enregistre votre décision. Envoyez-le par le canal de l’employeur, puis enregistrez l’envoi séparément.",
  "Open a reviewed resume for this offer and select this application to approve its package.":
    "Ouvrez un CV vérifié pour cette offre et sélectionnez cette candidature afin d’approuver son dossier.",
  Action: "Action",
  "Reopen as a draft": "Rouvrir comme brouillon",
  "Record a status change": "Enregistrer un changement d’état",
  "Correct the latest change": "Corriger le dernier changement",
  "New status": "Nouvel état",
  "Choose a status": "Choisir un état",
  "Note (optional)": "Note (facultative)",
  "I confirm reopening this application as a new draft":
    "Je confirme la réouverture de cette candidature comme nouveau brouillon",
  "I confirm I already submitted this application to the employer":
    "Je confirme avoir déjà envoyé cette candidature à l’employeur",
  "I want a separate active application for this opportunity":
    "Je souhaite une candidature active distincte pour cette opportunité",
  "Reopen application": "Rouvrir la candidature",
  "Save status": "Enregistrer l’état",
  "Status history": "Historique des états",
  "Loading status history…": "Chargement de l’historique des états…",
  "No manual status changes yet.":
    "Aucun changement d’état manuel pour le moment.",
  "Correction · ": "Correction · ",
  "Reopened · ": "Rouverte · ",
  "Phase {{phase}} · {{date}}": "Phase {{phase}} · {{date}}",
  "Load more history": "Charger plus d’historique",
};

const storageKey = "careeros.locale";

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (message: string, values?: Record<string, string | number>) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (
    value: Date | string,
    options?: Intl.DateTimeFormatOptions,
  ) => string;
}

function initialLocale(): Locale {
  try {
    const saved = globalThis.localStorage.getItem(storageKey);
    if (saved === "en" || saved === "fr") return saved;
  } catch {
    // Language selection still works when browser storage is unavailable.
  }
  return globalThis.navigator.languages.some((language) =>
    language.toLowerCase().startsWith("fr"),
  )
    ? "fr"
    : "en";
}

function interpolate(
  message: string,
  values: Record<string, string | number> = {},
) {
  return message.replace(/\{\{(\w+)\}\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder,
  );
}

function translate(
  locale: Locale,
  message: string,
  values?: Record<string, string | number>,
) {
  const translated = locale === "fr" ? (french[message] ?? message) : message;
  return interpolate(translated, values);
}

const defaultValue: I18nValue = {
  locale: "en",
  setLocale: () => undefined,
  t: (message, values) => translate("en", message, values),
  formatNumber: (value, options) =>
    new Intl.NumberFormat("en", options).format(value),
  formatDate: (value, options) =>
    new Intl.DateTimeFormat("en", options).format(
      typeof value === "string" ? new Date(value) : value,
    ),
};

const I18nContext = createContext<I18nValue>(defaultValue);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      globalThis.localStorage.setItem(storageKey, locale);
    } catch {
      // The active in-memory locale remains usable without persistence.
    }
  }, [locale]);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      setLocale,
      t: (message, values) => translate(locale, message, values),
      formatNumber: (number, options) =>
        new Intl.NumberFormat(locale, options).format(number),
      formatDate: (date, options) =>
        new Intl.DateTimeFormat(locale, options).format(
          typeof date === "string" ? new Date(date) : date,
        ),
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// Hooks and providers intentionally share this small localization module.
// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  return useContext(I18nContext);
}

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <label
      className={compact ? "language-selector compact" : "language-selector"}
    >
      <span>{t("Language")}</span>
      <select
        aria-label={t("Language")}
        value={locale}
        onChange={(event) => {
          setLocale(event.currentTarget.value === "fr" ? "fr" : "en");
        }}
      >
        <option value="en">{t("English")}</option>
        <option value="fr">{t("French")}</option>
      </select>
    </label>
  );
}
