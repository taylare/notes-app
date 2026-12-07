import Icon from './Icon.jsx';

/** The pill shaped search box used at the top of the folders and the notes list. */
export default function SearchField({ value, onChange, placeholder = 'Search' }) {
  return (
    <div className="search-field">
      <Icon name="search" />
      <input
        className="search-input"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
      />
      {value && (
        <button type="button" className="search-clear" onClick={() => onChange('')} aria-label="Clear search">
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}
