import { useEffect, useState } from 'react';
import { drawScoreCard, type ScoreCardContent } from './drawScoreCard.ts';

interface ScoreCardProps {
  content: ScoreCardContent;
  fileName: string;
}

/** The finished card, with buttons to keep it or send it to someone. */
export function ScoreCard({ content, fileName }: ScoreCardProps) {
  const [card, setCard] = useState<{ url: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  const { photo, title, difficulty, result } = content;

  useEffect(() => {
    let current = true;
    let url: string | null = null;
    drawScoreCard({ photo, title, difficulty, result })
      .then((blob) => {
        if (!current) return;
        url = URL.createObjectURL(blob);
        setCard({ url, file: new File([blob], fileName, { type: blob.type }) });
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo, title, difficulty, result, fileName]);

  // The text beside the card says everything else.
  if (failed) return <p className="grade">{result.grade}</p>;

  const combo = result.fullCombo ? 'full combo' : `longest combo ${result.maxCombo}`;
  const picture = photo ? 'Your photo' : 'Score card';
  return (
    <div className="score-card">
      <div className="score-card-frame">
        {card && (
          <img
            src={card.url}
            alt={`${picture} with grade ${result.grade}, ${combo}, ${result.score.toLocaleString('en')} points`}
          />
        )}
      </div>
      {card && (
        <div className="actions">
          <a className="button" href={card.url} download={fileName}>
            {photo ? 'Save photo' : 'Save card'}
          </a>
          {canShare(card.file) && (
            <button type="button" className="button" onClick={() => share(card.file)}>
              Share
            </button>
          )}
        </div>
      )}
      {photo && <p className="credits">Your photo stays on this device unless you share it.</p>}
    </div>
  );
}

function canShare(file: File): boolean {
  return navigator.canShare?.({ files: [file] }) ?? false;
}

function share(file: File): void {
  // Rejects when the player closes the share sheet, which is not an error.
  navigator.share({ files: [file] }).catch(() => {});
}
