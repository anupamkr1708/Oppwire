import { Button } from './Button';
import { CATEGORY_LABEL } from './CategoryChip';
import { PriorityBars } from './PriorityBars';
import { Select } from './Select';
import { Tag } from './Tag';
import type { Category, WhyRankedProps } from './types';

const CATEGORIES = Object.entries(CATEGORY_LABEL).map(([value, label]) => ({ value, label }));

export function WhyRanked({ priority, matched, boosts, classifier, model, confidence, onReclassify, category, taste, onCorrect }: WhyRankedProps) {
  return (
    <div className="ow-why">
      <div className="ow-why__row">
        <span className="ow-why__k">Priority</span>
        <span className="ow-why__v">
          <PriorityBars value={priority} isValueShown />
          {taste ? <span className="ow-why__mono ow-why__faint">{taste > 0 ? '+1, like posts you keep' : '-1, like posts you dismiss'}</span> : null}
        </span>
      </div>
      {onCorrect && category ? (
        <div className="ow-why__row">
          <span className="ow-why__k">Wrong?</span>
          <span className="ow-why__v"><Select label="Category" options={CATEGORIES} selected={[category]} onChange={([c]) => onCorrect(c as Category)} /></span>
        </div>
      ) : null}
      <div className="ow-why__row"><span className="ow-why__k">Matched</span><span className="ow-why__v ow-why__tags">{(matched ?? []).map((m) => <Tag key={m}>{m}</Tag>)}</span></div>
      {boosts && boosts.length ? (
        <div className="ow-why__row"><span className="ow-why__k">Boosts</span><span className="ow-why__v ow-why__list">{boosts.map((b) => <span key={b} className="ow-why__mono">{b}</span>)}</span></div>
      ) : null}
      <div className="ow-why__row">
        <span className="ow-why__k">Classified by</span>
        <span className="ow-why__v">
          <span className="ow-why__mono">{classifier || 'in-house'}</span>
          {model ? <span className="ow-why__mono ow-why__faint">{model}</span> : null}
          {confidence != null ? <span className="ow-why__mono ow-why__faint">{`${confidence}% confident`}</span> : null}
        </span>
      </div>
      {onReclassify ? <div className="ow-why__actions"><Button variant="secondary" size="sm" icon="rotate-ccw" onClick={onReclassify}>Reclassify</Button></div> : null}
    </div>
  );
}
