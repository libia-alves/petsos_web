import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/complaints/Badges';
import { AGENCY_NAMES, getSimilarityConfig } from '@/constants/agencies.constants';
import { formatMeters, formatTimeOffset } from '@/utils/format.utils';

/** Selo de duplicata ou reincidência para a lista da caixa (null se não houver nada a avisar) */
export function SimilarityBadge({ similarity }) {
  const relation = similarity?.hasPossibleDuplicate
    ? 'possivel_duplicata'
    : similarity?.isRecurrent
      ? 'reincidencia'
      : null;
  if (!relation) return null;

  const { label, color } = getSimilarityConfig(relation);
  return (
    <span className="badge" style={{ '--badge-color': color }}>
      {label}
    </span>
  );
}

function CaseRow({ similarCase, baseDate }) {
  const { label, color } = getSimilarityConfig(similarCase.relation);
  const destination = similarCase.agencyId
    ? `Encaminhada ao ${AGENCY_NAMES[similarCase.agencyId] ?? similarCase.agencyId}`
    : 'Ainda não encaminhada a um órgão';

  return (
    <li className="similar-row">
      <div className="similar-row-main">
        <span className="badge" style={{ '--badge-color': color }}>
          {label}
        </span>
        <strong>{similarCase.title}</strong>
        <small>
          a {formatMeters(similarCase.distanceM)} · {formatTimeOffset(baseDate, similarCase.createdAt)} · {destination}
        </small>
      </div>
      <div className="similar-row-side">
        <StatusBadge status={similarCase.status} />
        {similarCase.ownCase && similarCase.forwardingId && (
          <Link to={`/orgao/casos/${similarCase.forwardingId}`} className="btn btn-ghost btn-sm">
            Abrir {similarCase.protocol}
          </Link>
        )}
      </div>
    </li>
  );
}

// Casos parecidos com a denúncia (mesmo local, de todos os órgãos).
// Nunca mostra quem denunciou
export default function SimilarCases({ similar, baseDate }) {
  if (!similar) return null;

  const { summary, cases = [], radiusM, unavailable } = similar;

  if (unavailable) {
    return <p className="form-hint">Não foi possível conferir casos parecidos agora. Tente recarregar a página.</p>;
  }

  return (
    <>
      {summary?.hasPossibleDuplicate && (
        <div className="notice">
          <p>
            <strong>
              {summary.possibleDuplicateCount === 1
                ? 'Possível duplicata.'
                : `${summary.possibleDuplicateCount} possíveis duplicatas.`}
            </strong>{' '}
            Há denúncia do mesmo animal neste local, registrada na mesma época. Confira antes de abrir um novo caso.
          </p>
        </div>
      )}

      {summary?.isRecurrent && (
        <div className="notice">
          <p>
            <strong>Local reincidente.</strong> Já {summary.priorCaseCount === 1 ? 'houve 1 denúncia' : `houve ${summary.priorCaseCount} denúncias`}{' '}
            neste local no último ano. Vale priorizar.
          </p>
        </div>
      )}

      {cases.length === 0 ? (
        <p className="form-hint">Nenhuma outra denúncia num raio de {radiusM} m. É um caso novo no local.</p>
      ) : (
        <>
          <ul className="similar-list">
            {cases.map((similarCase) => (
              <CaseRow key={similarCase.complaintId} similarCase={similarCase} baseDate={baseDate} />
            ))}
          </ul>
          <p className="form-hint">
            Considera denúncias num raio de {radiusM} m, de todos os órgãos, dos últimos 12 meses.
          </p>
        </>
      )}
    </>
  );
}
