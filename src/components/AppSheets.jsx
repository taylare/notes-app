import { useRef, useState } from 'react';
import Sheet from './Sheet.jsx';
import Icon from './Icon.jsx';
import { vkField } from '../utils/virtualKeyboard.js';
import ListSprite from './ListSprite.jsx';
import { SKIES } from '../hooks/useSky.js';
import { DEFAULT_ICON, LIST_COLORS, LIST_ICONS } from '../utils/lists.js';
import { MAX_TITLE_LENGTH } from '../utils/reminders.js';


/** Make a new list, or rename, recolour and re-icon an existing one. */
export function ListFormSheet({ list, onSave, onClose }) {
  const [name, setName] = useState(list?.name ?? '');
  const [color, setColor] = useState(list?.color ?? LIST_COLORS[0].key);
  const [icon, setIcon] = useState(list?.icon ?? DEFAULT_ICON);
  const canSave = name.trim().length > 0;

  const submit = (event) => {
    event.preventDefault();
    if (!canSave) return;
    onSave(name, color, icon);
    onClose();
  };

  return (
    <Sheet title={list ? 'Edit list' : 'New list'} onClose={onClose} size="small">
      <form onSubmit={submit} className="reminder-form">
        {/* A live preview, so the choices below show up straight away */}
        <div className="list-preview">
          <span className="list-preview-badge">
            <ListSprite color={color} icon={icon} />
          </span>
          <input
            className="title-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="List name"
            aria-label="List name"
            enterKeyHint="done"
            {...vkField}
          />
        </div>

        <div className="form-card">
          <p className="form-heading">Colour</p>
          <div className="color-choices" role="radiogroup" aria-label="List colour">
            {LIST_COLORS.map((choice) => (
              <button
                key={choice.key}
                type="button"
                role="radio"
                aria-checked={color === choice.key}
                aria-label={choice.label}
                className={`color-choice ${color === choice.key ? 'is-on' : ''}`}
                style={{ '--choice-colour': choice.swatch }}
                onClick={() => setColor(choice.key)}
              />
            ))}
          </div>
        </div>

        <div className="form-card">
          <p className="form-heading">Icon</p>
          <div className="icon-choices" role="radiogroup" aria-label="List icon">
            {LIST_ICONS.map((choice) => (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={icon === choice}
                aria-label={`Icon: ${choice}`}
                className={`icon-choice ${icon === choice ? 'is-on' : ''}`}
                onClick={() => setIcon(choice)}
              >
                <ListSprite color={color} icon={choice} />
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-footer">
          <button type="submit" className="pill-button is-primary is-wide" disabled={!canSave}>
            {list ? 'Save' : 'Create list'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Pick which list a reminder should move to. */
export function ListPickSheet({ lists, currentListId, onPick, onClose }) {
  return (
    <Sheet title="Move to list" onClose={onClose} size="small">
      <div className="sheet-list">
        {lists.map((list) => (
          <button
            key={list.id}
            type="button"
            className={`sheet-row ${list.id === currentListId ? 'is-on' : ''}`}
            onClick={() => {
              onPick(list.id);
              onClose();
            }}
          >
            <ListSprite color={list.color} icon={list.icon} />
            <span className="sheet-row-label">{list.name}</span>
            {list.id === currentListId && <Icon name="check" />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function Segmented({ label, value, options, onChange }) {
  return (
    <div className="setting">
      <p className="setting-label">{label}</p>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            className={`segment ${value === option.value ? 'is-on' : ''}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Switch({ label, hint, isOn, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={isOn} className="switch-row" onClick={() => onChange(!isOn)}>
      <span className="switch-text">
        <span className="setting-label">{label}</span>
        {hint && <span className="setting-hint">{hint}</span>}
      </span>
      <span className={`switch ${isOn ? 'is-on' : ''}`} aria-hidden="true" />
    </button>
  );
}

/** Looks, sorting, alerts, behaviour and backup. */
export function SettingsSheet({ prefs, onPref, alertsHint, onAlertsChange, onExport, onImport, saveFailed, onClose }) {
  const fileInputRef = useRef(null);

  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="setting">
        <p className="setting-label">Sky</p>
        <div className="sky-choices" role="radiogroup" aria-label="Sky">
          {SKIES.map((sky) => (
            <button
              key={sky.key}
              type="button"
              role="radio"
              aria-checked={prefs.sky === sky.key}
              className={`sky-choice sky-${sky.key} ${prefs.sky === sky.key ? 'is-on' : ''}`}
              onClick={() => onPref('sky', sky.key)}
            >
              {sky.label}
            </button>
          ))}
        </div>
      </div>

      <Segmented
        label="Sort lists by"
        value={prefs.sort}
        onChange={(value) => onPref('sort', value)}
        options={[
          { value: 'created', label: 'Added' },
          { value: 'due', label: 'Due' },
          { value: 'priority', label: 'Priority' },
          { value: 'title', label: 'Title' },
        ]}
      />

      <Switch
        label="Show crossed off by default"
        hint="Each list can override this from its own ••• menu."
        isOn={prefs.showCrossedOff}
        onChange={(value) => onPref('showCrossedOff', value)}
      />
      <Switch label="Alerts" hint={alertsHint} isOn={prefs.alerts} onChange={onAlertsChange} />
      <Switch
        label="Critters"
        hint="Sylvie, China and the sprites keep you company."
        isOn={prefs.critters}
        onChange={(value) => onPref('critters', value)}
      />

      <div className="setting">
        <p className="setting-label">Backup</p>
        <p className="setting-hint">Your reminders are saved on this device only. Save a copy now and then.</p>
        {saveFailed && <p className="setting-warning">This browser would not save your reminders. Download a backup so nothing gets lost.</p>}
        <div className="sheet-actions left">
          <button type="button" className="pill-button" onClick={onExport}>
            <Icon name="download" /> Save backup
          </button>
          <button type="button" className="pill-button" onClick={() => fileInputRef.current?.click()}>
            <Icon name="upload" /> Restore
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const [file] = event.target.files;
              if (file) onImport(file);
              event.target.value = '';
            }}
          />
        </div>
      </div>
    </Sheet>
  );
}

/** Shows a list as plain text, one item per line, ready to copy into notes, a message or a spreadsheet. */
export function ExportListSheet({ title, buildText, onCopied, onClose }) {
  const [includeCrossedOff, setIncludeCrossedOff] = useState(false);
  const text = buildText(includeCrossedOff);
  const fieldRef = useRef(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers: select the text and use the legacy copy command instead
      fieldRef.current?.select();
      document.execCommand('copy');
    }
    onCopied();
    onClose();
  };

  return (
    <Sheet title={`Copy ${title}`} onClose={onClose}>
      <div className="reminder-form">
        <div className="form-card">
          <textarea
            ref={fieldRef}
            className="export-text"
            value={text}
            readOnly
            rows={Math.min(Math.max(text.split('\n').length, 3), 12)}
            aria-label="List as text"
            placeholder="Nothing to copy yet"
          />
        </div>
        <div className="form-card">
          <Switch label="Include crossed off" hint="Written with an x in front." isOn={includeCrossedOff} onChange={setIncludeCrossedOff} />
        </div>
        <div className="sheet-footer">
          <button type="button" className="pill-button is-wide is-primary" disabled={!text} onClick={copy}>
            Copy
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/** Make or rename a heading, a title that groups the reminders under it inside a list. */
export function HeadingSheet({ heading, onSave, onClose }) {
  const [title, setTitle] = useState(heading?.title ?? '');

  const submit = (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    onSave(title.trim());
    onClose();
  };

  return (
    <Sheet title={heading ? 'Rename heading' : 'New heading'} onClose={onClose} size="small">
      <form onSubmit={submit} className="reminder-form">
        <div className="form-card">
          <input
            className="title-input"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Heading, like Groceries"
            aria-label="Heading"
            enterKeyHint="done"
            {...vkField}
          />
        </div>
        <div className="sheet-footer">
          <button type="submit" className="pill-button is-wide is-primary" disabled={!title.trim()}>
            {heading ? 'Save' : 'Add heading'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
