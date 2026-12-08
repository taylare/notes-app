import { useState } from 'react';
import Icon from './Icon.jsx';
import ContextMenu from './ContextMenu.jsx';
import CritterStage from './CritterStage.jsx';
import ListSprite from './ListSprite.jsx';
import QuickAdd from './QuickAdd.jsx';
import ReminderRow from './ReminderRow.jsx';
import SearchField from './SearchField.jsx';
import { Confetti, useCheckBursts } from './CheckFx.jsx';
import { accentOf } from '../utils/lists.js';

const SORT_LABELS = { created: 'Date created', due: 'Due date', priority: 'Priority', title: 'Title' };

/** How far along a parent reminder's subtasks are, or null when it has none. */
function progressFor(reminder, allReminders) {
  const children = allReminders.filter((entry) => entry.parentId === reminder.id);
  if (children.length === 0) return null;
  return { done: children.filter((child) => child.completedAt).length, total: children.length };
}

/**
 * The reminders in one list (or a smart list), in frosted cards the critters stand on.
 * The pane plays the check off show itself, because it knows where each circle is.
 */
export default function ListPane({
  title,
  color,
  sections,
  allReminders,
  lists,
  totalCount,
  isSmart,
  isCompletedView,
  canAdd,
  query,
  onQuery,
  tagOptions = [],
  activeTags = [],
  onToggleTag,
  prefs,
  onPref,
  crossedOffShown,
  onToggleCrossedOff,
  canGoBack,
  icon,
  backLabel,
  onBack,
  onToggle,
  onOpen,
  onMenu,
  onDelete,
  onQuickAdd,
  onHeadingMenu,
  onNewHeading,
  onRename,
  noun = 'Reminder', // lists other than Reminders hold items, not reminders
  onNewReminder,
  listActions,
  cast,
  cheerSignal,
  confettiKey,
}) {
  const [optionsPoint, setOptionsPoint] = useState(null);
  const { columnRef, fire, layer } = useCheckBursts();

  const openOptions = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setOptionsPoint({ x: box.right - 240, y: box.bottom + 6 });
  };

  const handleToggle = (reminder, checkbox) => {
    const result = onToggle(reminder);
    // Unticking is quiet. Only finishing something gets the show.
    if (result && !result.isUndone) fire(checkbox);
    return result;
  };

  const optionItems = [
    // The choice belongs to this list, so smart views and tag views do not offer it
    ...(!isCompletedView && !isSmart
      ? [{ label: crossedOffShown ? 'Hide crossed off' : 'Show crossed off', icon: 'check', onSelect: onToggleCrossedOff }]
      : []),
    ...Object.entries(SORT_LABELS).map(([key, label]) => ({
      label: `Sort by ${label.toLowerCase()}`,
      icon: prefs.sort === key ? 'check' : undefined,
      isHidden: isSmart,
      onSelect: () => onPref('sort', key),
    })),
    ...(listActions.length > 0 ? [{ divider: true }, ...listActions] : []),
  ];

  // Each circle wears the colour of the list the reminder lives in
  const listOf = (reminder) => lists.find((list) => list.id === reminder.listId);
  const isEmpty = sections.length === 0;
  const lastIndex = sections.length - 1;
  const hasHeadings = sections.some((section) => section.headingId);

  return (
    <section className="pane pane-list">
      <div className="pane-scroll">
        <div className="pane-column" ref={columnRef}>
          <header className="pane-header">
            {canGoBack ? (
              <button type="button" className="back-button" onClick={onBack}>
                <Icon name="back" />
                <span>{backLabel}</span>
              </button>
            ) : (
              <span />
            )}
            <div className="header-actions">
              <button type="button" className="round-button" onClick={openOptions} aria-label="List options" aria-haspopup="menu">
                <Icon name="more" />
              </button>
            </div>
          </header>

          <div className="list-heading">
            <ListSprite color={color} icon={icon} />
            <h1 className="app-title">{title}</h1>
            <span className="list-count" aria-label={`${totalCount} ${noun.toLowerCase()}s`}>
              {totalCount}
            </span>
          </div>

          <SearchField value={query} onChange={onQuery} placeholder={`Search ${noun.toLowerCase()}s`} />

          {/* Tags used in this list, tap to filter. Tags work across every list. */}
          {tagOptions.length > 0 && (
            <div className="tag-filter" role="group" aria-label="Filter by tag">
              {tagOptions.map((tag) => (
                <button key={tag} type="button" className={`tag-chip ${activeTags.includes(tag) ? 'is-active' : ''}`} aria-pressed={activeTags.includes(tag)} onClick={() => onToggleTag(tag)}>
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {isEmpty ? (
            <div className="card reminder-card" data-platform>
              {query ? (
                <>
                  <p className="empty-title">Nothing found</p>
                  <p className="empty-hint">Try another word, or check the spelling.</p>
                </>
              ) : (
                <>
                  <p className="empty-title">{isCompletedView ? 'Nothing finished yet' : 'All clear'}</p>
                  <p className="empty-hint">
                    {isCompletedView ? 'Tick something off and it will wait here.' : canAdd ? 'Add a reminder below.' : 'Nothing here right now.'}
                  </p>
                </>
              )}
              {canAdd && !query && activeTags.length === 0 && <QuickAdd noun={noun} onAdd={(parsed) => onQuickAdd(parsed, null)} />}
            </div>
          ) : (
            sections.map((section, index) => (
              <div key={section.key} className="note-group">
                <div className="card reminder-card" {...(index === 0 ? { 'data-platform': true } : {})}>
                  {section.label && (
                    <h2 className={`card-title ${section.headingId ? 'is-heading' : ''}`}>
                      {section.icon && <ListSprite color={section.accent} icon={section.icon} />}
                      <span className="heading-text">{section.label}</span>
                      {section.headingId && (
                        <button
                          type="button"
                          className="heading-more"
                          aria-label={`Options for ${section.label}`}
                          aria-haspopup="menu"
                          onClick={(event) => {
                            const box = event.currentTarget.getBoundingClientRect();
                            onHeadingMenu(section.headingId, box.right - 240, box.bottom + 6);
                          }}
                        >
                          <Icon name="more" />
                        </button>
                      )}
                    </h2>
                  )}
                  {section.rows.map(({ reminder, depth }) => (
                    <ReminderRow
                      key={reminder.id}
                      reminder={reminder}
                      depth={depth}
                      accent={accentOf(listOf(reminder)?.color ?? color)}
                      listName={isSmart ? listOf(reminder)?.name : null}
                      subtaskProgress={depth === 0 ? progressFor(reminder, allReminders) : null}
                      onToggle={handleToggle}
                      onOpen={onOpen}
                      onRename={onRename}
                      onMenu={onMenu}
                      onDelete={onDelete}
                    />
                  ))}
                  {/* With headings, every section can take a new reminder under its own heading */}
                  {canAdd && !query && activeTags.length === 0 && (hasHeadings ? true : index === lastIndex) && (
                    <QuickAdd noun={noun} onAdd={(parsed) => onQuickAdd(parsed, section.headingId ?? null)} />
                  )}
                </div>
              </div>
            ))
          )}

          {layer}
          <CritterStage cast={cast} cheerSignal={cheerSignal} />
        </div>
      </div>

      {confettiKey > 0 && <Confetti key={confettiKey} />}

      <footer className="pane-bar">
        {/* A heading splits a list into boxes, like one per person on a presents list */}
        {!isCompletedView && !isSmart && (
          <button type="button" className="bar-pill bar-action" onClick={onNewHeading}>
            <Icon name="heading" />
            Add heading
          </button>
        )}
        {!isCompletedView && (
          <button type="button" className="compose-button" onClick={onNewReminder} aria-label={`New ${noun.toLowerCase()} with details`}>
            <Icon name="plus" />
          </button>
        )}
      </footer>

      {optionsPoint && <ContextMenu x={optionsPoint.x} y={optionsPoint.y} items={optionItems} onClose={() => setOptionsPoint(null)} />}
    </section>
  );
}
