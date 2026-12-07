import Icon from './Icon.jsx';
import CritterStage from './CritterStage.jsx';

/** Shown on a wide screen when no note is open: a sleepy cat and an invitation. */
export default function EmptyEditor({ cast, onCompose }) {
  return (
    <section className="pane pane-editor">
      <div className="pane-scroll">
        <div className="pane-column editor-column">
          <div className="card paper empty-paper" data-platform>
            <p className="empty-title">Nothing open</p>
            <p className="empty-hint">Pick a note from the list, or start a fresh one.</p>
            <button type="button" className="pill-button is-primary" onClick={onCompose}>
              <Icon name="compose" /> New note
            </button>
          </div>
          <CritterStage cast={cast} />
        </div>
      </div>
    </section>
  );
}
