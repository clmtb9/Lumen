import { useState } from "react";
import { Bookmark, Highlighter } from "lucide-react";
import {
  ANNOTATION_CATEGORY_LABELS,
  PERSONAL_COLOR_LABELS,
  segmentParagraphTextWithFallback,
} from "../domain/highlights";
import type {
  ContentParagraph,
  PersonalHighlight,
  PersonalHighlightColor,
  SystemAnnotation,
} from "../domain/types";

interface AnnotatedParagraphProps {
  paragraph: ContentParagraph;
  visibleSystemAnnotations: SystemAnnotation[];
  personalHighlights: PersonalHighlight[];
  onClickSystemAnnotation: (annotation: SystemAnnotation) => void;
  onCreatePersonalAnnotation: (params: {
    paragraphId: string;
    exactQuote: string;
    startOffset: number;
    endOffset: number;
    color: PersonalHighlightColor;
    noteBody: string;
  }) => void;
  isBookmark?: boolean;
  canBookmark?: boolean;
  onSetBookmark?: () => void;
}

const COLORS: PersonalHighlightColor[] = ["sable", "sauge", "ardoise", "ambre"];

export function AnnotatedParagraph({
  paragraph,
  visibleSystemAnnotations,
  personalHighlights,
  onClickSystemAnnotation,
  onCreatePersonalAnnotation,
  isBookmark = false,
  canBookmark = false,
  onSetBookmark,
}: AnnotatedParagraphProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [quoteInput, setQuoteInput] = useState("");
  const [color, setColor] = useState<PersonalHighlightColor>("sable");
  const [noteBody, setNoteBody] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const { segments, detachedSystem, detachedPersonal } = segmentParagraphTextWithFallback(
    paragraph.text,
    visibleSystemAnnotations,
    personalHighlights,
  );

  function openAnnotator() {
    const selection = typeof window !== "undefined" ? window.getSelection()?.toString().trim() ?? "" : "";
    if (selection && paragraph.text.includes(selection)) {
      setQuoteInput(selection);
    } else {
      const defaultQuote = paragraph.text.split(" ").slice(0, 6).join(" ").replace(/[.,;:]+$/, "");
      setQuoteInput(defaultQuote);
    }
    setFormError(null);
    setIsAdding(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = quoteInput.trim();
    if (!trimmed) {
      setFormError("Saisissez ou sélectionnez un extrait présent dans ce paragraphe.");
      return;
    }
    const startOffset = paragraph.text.indexOf(trimmed);
    if (startOffset === -1) {
      setFormError("L'extrait doit correspondre exactement à un passage de ce paragraphe.");
      return;
    }
    onCreatePersonalAnnotation({
      paragraphId: paragraph.id,
      exactQuote: trimmed,
      startOffset,
      endOffset: startOffset + trimmed.length,
      color,
      noteBody: noteBody.trim(),
    });
    setIsAdding(false);
    setNoteBody("");
    setFormError(null);
  }

  return (
    <div
      id={`para-${paragraph.id}`}
      className={`paragraph-block ${isBookmark ? "is-bookmark" : ""}`}
    >
      <p className="paragraph-text">
        {segments.map((seg) => {
          const hasSys = seg.systemAnnotations.length > 0;
          const hasPers = seg.personalHighlights.length > 0;
          const topSys = seg.systemAnnotations[0];
          const topPers = seg.personalHighlights[0];

          const persClass = hasPers ? `hl-pers color-${topPers.color}` : "";

          if (hasSys && topSys) {
            const categoriesLabel = seg.systemAnnotations
              .map((a) => ANNOTATION_CATEGORY_LABELS[a.category])
              .join(", ");
            return (
              <button
                key={`${seg.start}-${seg.end}`}
                type="button"
                className={`hl-sys cat-${topSys.category} ${persClass}`}
                title={`Signalement système : ${categoriesLabel} — cliquer pour la justification`}
                onClick={() => onClickSystemAnnotation(topSys)}
              >
                {seg.text}
              </button>
            );
          }

          if (hasPers && topPers) {
            return (
              <mark
                key={`${seg.start}-${seg.end}`}
                className={persClass}
                title={`Surlignage personnel (${PERSONAL_COLOR_LABELS[topPers.color]})`}
              >
                {seg.text}
              </mark>
            );
          }

          return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
        })}
      </p>

      {(detachedSystem.length > 0 || detachedPersonal.length > 0) && (
        <div className="detached-notice" role="status">
          <strong>Ancrage décalé après mise à jour du texte</strong>
          {detachedSystem.map((ann) => (
            <button
              key={ann.id}
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ alignSelf: "flex-start", paddingLeft: 0 }}
              onClick={() => onClickSystemAnnotation(ann)}
            >
              [{ANNOTATION_CATEGORY_LABELS[ann.category]}] « {ann.anchor.exact_quote} »
            </button>
          ))}
          {detachedPersonal.map((ph) => (
            <span key={ph.id}>
              [Surlignage perso · {PERSONAL_COLOR_LABELS[ph.color]}] « {ph.anchor.exact_quote} »
            </span>
          ))}
        </div>
      )}

      <div className="paragraph-actions">
        {isBookmark && (
          <span className="badge-tag status-en_cours">
            <Bookmark size={11} aria-hidden="true" />
            Reprise ici
          </span>
        )}
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={openAnnotator}
        >
          <Highlighter size={12} aria-hidden="true" />
          <span>Annoter</span>
        </button>
        {canBookmark && onSetBookmark && !isBookmark && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onSetBookmark}
          >
            <Bookmark size={12} aria-hidden="true" />
            <span>Marquer ma reprise</span>
          </button>
        )}
      </div>

      {isAdding && (
        <form className="inline-annotator" onSubmit={handleSave}>
          <div className="section-label">Nouveau surlignage personnel (séparé du système)</div>
          <label>
            <span className="subtle-note">Extrait exact à surligner</span>
            <input
              type="text"
              value={quoteInput}
              onChange={(e) => setQuoteInput(e.target.value)}
            />
          </label>
          <div className="color-swatches" role="radiogroup" aria-label="Teinte du surlignage">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                className={`swatch-btn ${color === c ? "active" : ""}`}
                onClick={() => setColor(c)}
              >
                <span
                  className="swatch-circle"
                  style={{ background: `var(--pers-${c})` }}
                />
                <span>{PERSONAL_COLOR_LABELS[c]}</span>
              </button>
            ))}
          </div>
          <label>
            <span className="subtle-note">Note personnelle (optionnelle, Markdown)</span>
            <textarea
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Ajouter une réflexion ou une question à relire..."
            />
          </label>
          {formError && <div className="feedback-line error">{formError}</div>}
          <div className="toolbar-row">
            <button type="submit" className="btn btn-sm btn-primary">
              Enregistrer
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setIsAdding(false)}
            >
              Annuler
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
