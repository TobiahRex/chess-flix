import React from 'react';

export default function AnalysisControls({
  depth,
  setDepth,
  previewCount,
  setPreviewCount,
  handleGetPreviews,
  fetching,
  error,
}) {
  return (
    <section className="panel analysis-panel" aria-labelledby="analysis-title">
      <div className="panel-heading">
        <span className="step-number">02</span>
        <div><span className="section-kicker">FIND A WAY FORWARD</span><h2 id="analysis-title">Explore next moves</h2></div>
      </div>
      <p className="panel-description">Ask Stockfish to build candidate lines from the current board position.</p>

      <label className="range-label" htmlFor="analysis-depth">
        <span>Analysis depth</span><strong>{depth} <small>ply</small></strong>
      </label>
      <input
        className="range-input"
        id="analysis-depth"
        name="analysis-depth"
        type="range"
        min="1"
        max="40"
        value={depth}
        onChange={(event) => setDepth(Number(event.target.value))}
      />

      <label className="range-label scenario-label" htmlFor="preview-size">
        <span>Lines to compare</span><strong>{previewCount} <small>lines</small></strong>
      </label>
      <input
        className="range-input"
        id="preview-size"
        name="preview-size"
        type="range"
        min="1"
        max="6"
        value={previewCount}
        onChange={(event) => setPreviewCount(Number(event.target.value))}
      />

      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-button analyze-button" type="button" onClick={handleGetPreviews} disabled={fetching}>
        {fetching ? <><span className="button-spinner" /> Finding candidate lines…</> : <>Analyze this position <span aria-hidden="true">↗</span></>}
      </button>
      <div className="analysis-footnote"><span aria-hidden="true">✦</span> Powered by Stockfish</div>
    </section>
  );
}
