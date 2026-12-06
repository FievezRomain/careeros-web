import type { Recommendation } from "./jobs-http";
import { qualificationLabel } from "./qualification-label";
import { useI18n } from "../i18n/i18n";

const reasons: Record<Recommendation["reason"], string> = {
  qualified: "Meets your current search criteria.",
  paused: "Your automatic search is paused.",
  ignored: "You marked this opportunity as ignored.",
  expired: "This opportunity has expired.",
  applied: "You already applied to this opportunity.",
  not_recent: "This opportunity is outside the current matching window.",
  excluded: "This opportunity matches one of your exclusions.",
  criteria_mismatch: "This opportunity falls outside your search criteria.",
  criteria_unknown: "Some search criteria could not be verified.",
  hybrid_cadence_mismatch: "Required hybrid cadence is incompatible.",
  hard_conflict: "A confirmed conflict blocks eligibility.",
  insufficient_evidence: "There is insufficient evidence to calculate a score.",
  external_to_verify: "The source has not provided verified full text.",
  below_threshold: "The score falls below your recommendation threshold.",
};

export const cadenceDetails = {
  matches: "Hybrid cadence matches your preference.",
  differs: "Hybrid cadence differs from your preference.",
  unknown: "Hybrid cadence to verify.",
};
export const directionDetails = {
  evidenced: "The title reflects a role family in your career direction.",
  unknown: "Alignment with your career direction is unverified.",
};

const statuses = {
  satisfied: "Satisfied",
  partial: "Partially satisfied",
  missing: "Missing",
  unknown: "Unknown",
};

const uncertainties = {
  unconfirmed_profile_facts:
    "Some requirements lack confirmed profile evidence.",
  no_verified_requirements: "No verified requirements are available.",
  external_to_verify: "The external source still requires verification.",
};

type Finding = Recommendation["match"]["findings"][number];

function requiredEvidence(
  finding: Finding,
  t: (message: string, values?: Record<string, string | number>) => string,
) {
  const qualification = finding.qualification;
  if (qualification) {
    const required = qualificationLabel(
      qualification.unit,
      qualification.required,
      t,
    );
    const confirmed =
      qualification.confirmed === null
        ? t("The profile value needs confirmation.")
        : t("Profile confirms {{value}}.", {
            value: qualificationLabel(
              qualification.unit,
              qualification.confirmed,
              t,
            ),
          });
    return t("Required {{required}}. {{confirmed}}", { required, confirmed });
  }
  const confirmed =
    finding.confirmedLevel === null
      ? t("No confirmed profile level.")
      : t("Confirmed profile level {{level}}.", {
          level: finding.confirmedLevel,
        });
  return t("Required level {{level}}. {{confirmed}}", {
    level: finding.minimumLevel,
    confirmed,
  });
}

export function MatchExplanation({
  recommendation,
}: {
  recommendation: Recommendation;
}) {
  const { t } = useI18n();
  const { score, explanation, findings, limitation, hardConflicts } =
    recommendation.match;
  return (
    <>
      <p className="job-score">
        {score === null
          ? t("Score unavailable")
          : t("{{score}}% match", { score })}
      </p>
      <p>{t(reasons[recommendation.reason])}</p>
      {recommendation.hybridCadenceFit && (
        <p>{t(cadenceDetails[recommendation.hybridCadenceFit])}</p>
      )}
      {recommendation.directionAlignment && (
        <p>{t(directionDetails[recommendation.directionAlignment])}</p>
      )}
      <p>
        {t(
          "{{assessed}} of {{total}} requirements assessed. Earned {{earned}} of {{weight}} assessed weight.",
          {
            assessed: explanation.assessedRequirements,
            total: explanation.totalRequirements,
            earned: explanation.earnedWeight,
            weight: explanation.assessedWeight,
          },
        )}
      </p>
      {explanation.uncertainty && (
        <p>
          {t(uncertainties[explanation.uncertainty])}{" "}
          {t("Unknown requirements are excluded from the score.")}
        </p>
      )}
      {explanation.scoreBounds && (
        <p>
          {t(
            "Possible score after resolving unknowns: {{minimum}}–{{maximum}}%.",
            {
              minimum: explanation.scoreBounds.minimum,
              maximum: explanation.scoreBounds.maximum,
            },
          )}
        </p>
      )}
      <p>{limitation}</p>
      {findings.length > 0 && (
        <ul className="match-findings">
          {findings.map((finding) => (
            <li key={finding.requirementId}>
              <blockquote>{finding.statement}</blockquote>
              <strong>{t(statuses[finding.status])}</strong>
              {hardConflicts.includes(finding.requirementId) && (
                <p className="error-message">
                  {t("Hard eligibility conflict")}
                </p>
              )}
              <p>
                {requiredEvidence(finding, t)}{" "}
                {finding.earnedWeight === null
                  ? t("Weight {{weight}}. Excluded from the score.", {
                      weight: finding.weight,
                    })
                  : t("Weight {{weight}}. Contribution {{contribution}}.", {
                      weight: finding.weight,
                      contribution: finding.earnedWeight,
                    })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
