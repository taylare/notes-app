import { useRef, useState } from 'react';
import Sheet from './Sheet.jsx';
import Icon from './Icon.jsx';
import { FolderSprite } from './FolderPane.jsx';
import { SKIES } from '../hooks/useSky.js';
import { DEFAULT_FOLDER, FOLDER_COLORS, SYSTEM_FOLDERS } from '../utils/folders.js';

const MAX_FOLDER_NAME = 40;

/** Make a new folder, or rename and recolour an existing one. */
export function FolderFormSheet({ folder, onSave, onClose }) {
  const [name, setName] = useState(folder?.name ?? '');
  const [color, setColor] = useState(folder?.color ?? FOLDER_COLORS[0].key);
  const canSave = name.trim().length > 0;

  const submit = (event) => {
    event.preventDefault();
    if (!canSave) return;
    onSave(name, color);
    onClose();
  };

  return (
    <Sheet title={folder ? 'Edit folder' : 'New folder'} onClose={onClose} size="small">
      <form onSubmit={submit}>
        <input
          className="text-field"
          value={name}
          maxLength={MAX_FOLDER_NAME}
          onChange={(event) => setName(event.target.value)}
          placeholder="Folder name"
          aria-label="Folder name"
          enterKeyHint="done"
        />
        <p className="format-label">Sprite colour</p>
        <div className="color-choices" role="radiogroup" aria-label="Sprite colour">
          {FOLDER_COLORS.map((choice) => (
            <button
              key={choice.key}
              type="button"
              role="radio"
              aria-checked={color === choice.key}
              aria-label={choice.label}
              className={`color-choice ${color === choice.key ? 'is-on' : ''}`}
              onClick={() => setColor(choice.key)}
            >
              <FolderSprite color={choice.key} />
            </button>
          ))}
        </div>
        <div className="sheet-actions">
          <button type="button" className="pill-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="pill-button is-primary" disabled={!canSave}>
            {folder ? 'Save' : 'Create'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Pick which folder the note (or notes) should move to. */
export function MoveSheet({ folders, currentFolderId, onPick, onClose }) {
  const choices = [SYSTEM_FOLDERS[DEFAULT_FOLDER], ...folders];

  return (
    <Sheet title="Move to folder" onClose={onClose} size="small">
      <div className="sheet-list">
        {choices.map((folder) => (
          <button
            key={folder.id}
            type="button"
            className={`sheet-row ${folder.id === currentFolderId ? 'is-on' : ''}`}
            onClick={() => {
              onPick(folder.id);
              onClose();
            }}
          >
            <FolderSprite color={folder.color} />
            <span className="sheet-row-label">{folder.name}</span>
            {folder.id === currentFolderId && <Icon name="check" />}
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

/** Looks, sorting, behaviour and backup. */
export function SettingsSheet({ prefs, onPref, onExport, onImport, saveFailed, onClose }) {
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
        label="Sort notes by"
        value={prefs.sort}
        onChange={(value) => onPref('sort', value)}
        options={[
          { value: 'edited', label: 'Edited' },
          { value: 'created', label: 'Created' },
          { value: 'title', label: 'Title' },
        ]}
      />

      <Segmented
        label="New notes start with"
        value={prefs.startStyle}
        onChange={(value) => onPref('startStyle', value)}
        options={[
          { value: 'title', label: 'Title' },
          { value: 'heading', label: 'Heading' },
          { value: 'body', label: 'Body' },
        ]}
      />

      <Switch
        label="Move ticked items to the bottom"
        hint="Checked items hop down to the end of their checklist."
        isOn={prefs.sortChecked}
        onChange={(value) => onPref('sortChecked', value)}
      />
      <Switch
        label="Critters"
        hint="Sylvie, China and the sprites keep you company."
        isOn={prefs.critters}
        onChange={(value) => onPref('critters', value)}
      />

      <div className="setting">
        <p className="setting-label">Backup</p>
        <p className="setting-hint">Your notes live in this browser only. Save a copy now and then.</p>
        {saveFailed && <p className="setting-warning">This browser would not save your notes. Download a backup so nothing gets lost.</p>}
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
