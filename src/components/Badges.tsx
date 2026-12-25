import { AlertTriangle, Clock } from "lucide-react";
import {
  CORRECTION_LABELS,
  CORROBORATION_LABELS,
  DOCUMENT_FAMILY_LABELS,
  DOCUMENT_NATURE_LABELS,
  TEMPORAL_MATURITY_LABELS,
  formatShortDate,
} from "../domain/highlights";
import type {
  DocumentNatureBadge,
  TemporalMaturity,
  VerificationStateBadge,
} from "../domain/types";

interface DualBadgesProps {
  documentNature: DocumentNatureBadge;
  verificationState: VerificationStateBadge;
}

/**
 * Double lecture obligatoire : sépare visuellement la nature du document
 * de son état de contrôle (recoupement, date, erratum/rétractation).
 */
export function DualBadges({ documentNature, verificationState }: DualBadgesProps) {
  const isAlert =
    verificationState.correction_status === "retractation" ||
    verificationState.correction_status === "correction_majeure";
  const isWarn =
    verificationState.correction_status === "erratum" ||
    verificationState.textual_check_status === "non_effectue" ||
    verificationState.corroboration_status === "indexe_non_recoupe";

  return (
    <div className="dual-badges" aria-label="Double lecture : nature et état de contrôle">
      <div className="badge-group">
        <span className="badge-group-label">Nature</span>
        <span className="badge-group-value">
          {DOCUMENT_NATURE_LABELS[documentNature.nature]}
        </span>
        {DOCUMENT_FAMILY_LABELS[documentNature.document_family] !==
          DOCUMENT_NATURE_LABELS[documentNature.nature] && (
          <>
            <span aria-hidden="true">·</span>
            <span>{DOCUMENT_FAMILY_LABELS[documentNature.document_family]}</span>
          </>
        )}
      </div>

      <div
        className={`badge-group ${isAlert ? "is-alert" : isWarn ? "is-warn" : ""}`}
      >
        <span className="badge-group-label">Contrôle</span>
        <span className="badge-group-value">
          {CORROBORATION_LABELS[verificationState.corroboration_status]}
        </span>
        <span aria-hidden="true">·</span>
        <span>Vérifié : {formatShortDate(verificationState.last_verified_at)}</span>
        {verificationState.correction_status !== "aucun" && (
          <>
            <span aria-hidden="true">·</span>
            <span className="badge-group-value">
              {CORRECTION_LABELS[verificationState.correction_status]}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function TemporalMaturityBadge({ maturity }: { maturity: TemporalMaturity }) {
  return (
    <span className={`badge-tag maturity-${maturity}`}>
      <Clock size={12} aria-hidden="true" />
      <span>{TEMPORAL_MATURITY_LABELS[maturity]}</span>
    </span>
  );
}

export function PreprintBanner() {
  return (
    <div className="banner preprint" role="note">
      <div className="banner-content">
        <AlertTriangle size={16} className="banner-icon" aria-hidden="true" />
        <div>
          <strong>Prépublication ou sujet controversé (Option B)</strong> — Visible
          explicitement sans masquage par défaut. Les résultats n’ont pas encore fait
          l’objet d’une validation consolidée par les pairs.
        </div>
      </div>
    </div>
  );
}
