import { useState } from "react";
import { ChevronDown, ChevronUp, Scale } from "lucide-react";
import type { LimitsBox as LimitsBoxData, SourceRef } from "../domain/types";

interface LimitsBoxProps {
  limitsBox: LimitsBoxData;
  sourcesById: Map<string, SourceRef>;
  idPrefix: string;
}

const KIND_LABELS: Record<LimitsBoxData["items"][number]["kind"], string> = {
  limite_methodologique: "Limite méthodologique",
  contre_argument: "Contre-argument",
  zone_grise: "Zone grise",
};

/**
 * Encart permanent « Limites & contre-arguments » (2 lignes max par défaut + « Tout déplier »).
 */
export function LimitsBox({ limitsBox, sourcesById, idPrefix }: LimitsBoxProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      className="limits-box"
      aria-label="Limites et contre-arguments"
      data-testid={`limits-box-${idPrefix}`}
    >
      <div className="limits-box-header">
        <div className="limits-box-title">
          <Scale size={14} aria-hidden="true" />
          <span>Limites &amp; contre-arguments</span>
        </div>
        <button
          id={`toggle-limits-${idPrefix}`}
          type="button"
          className="btn btn-sm btn-ghost"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>{expanded ? "Replier" : "Tout déplier"}</span>
          {expanded ? (
            <ChevronUp size={14} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
        </button>
      </div>

      <p className={`limits-compact-text ${expanded ? "expanded" : ""}`}>
        {limitsBox.compact_summary}
      </p>

      {expanded && (
        <div className="limits-items">
          {limitsBox.items.map((item, idx) => (
            <div key={idx} className="limits-item">
              <strong>{KIND_LABELS[item.kind]} :</strong> {item.summary}
              {item.source_ids.length > 0 && (
                <div className="subtle-note" style={{ marginTop: 2 }}>
                  Sources :{" "}
                  {item.source_ids
                    .map((sid) => {
                      const src = sourcesById.get(sid);
                      return src ? `${src.source_name} (${src.doi_or_id})` : sid;
                    })
                    .join(" · ")}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
