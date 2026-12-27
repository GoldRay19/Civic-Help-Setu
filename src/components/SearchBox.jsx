import { useState } from 'react';
import { Search, ArrowRight, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useVoiceSearch } from '../hooks/useVoiceSearch';
import VoiceSearchPanel, { VoiceMicButton } from './common/VoiceSearchPanel';

const SearchBox = ({
  placeholder = 'Search for a service...',
  size = 'normal',
  onSearch,
  value: controlledValue,
  onChange: controlledOnChange,
}) => {
  const [internalQuery, setInternalQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [voicePanelOpen, setVoicePanelOpen] = useState(false);
  const navigate = useNavigate();

  const isControlled = controlledValue !== undefined;
  const currentQuery = isControlled ? controlledValue : internalQuery;

  const setQueryValue = (nextValue) => {
    if (isControlled && controlledOnChange) {
      controlledOnChange(nextValue);
    } else {
      setInternalQuery(nextValue);
    }
  };

  const voice = useVoiceSearch({
    onTranscriptChange: (spokenText) => {
      // Keep the main search input synchronized for direct editing, without auto-submitting
      setQueryValue(spokenText);
    },
  });

  const handleInputChange = (e) => {
    const nextValue = e.target.value;
    setQueryValue(nextValue);
    if (voicePanelOpen) {
      voice.setTranscriptDraft(nextValue);
    }
  };

  const submitQuery = (rawText) => {
    const q = String(rawText || '').trim();
    if (!q) return;

    if (onSearch) {
      onSearch(q);
    } else {
      navigate(`/assistant?q=${encodeURIComponent(q)}`);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    submitQuery(currentQuery);
  };

  const handleMicClick = () => {
    setVoicePanelOpen(true);
    voice.requestStartListening();
  };

  const isLarge = size === 'large';

  return (
    <div style={{ position: 'relative', width: '100%', zIndex: 10 }}>
      <style>{`

.search-box-clear{flex:0 0 auto;appearance:none;touch-action:manipulation;line-height:1;white-space:nowrap}
.search-box-clear svg{display:block;width:1rem;height:1rem;flex:0 0 auto;pointer-events:none}
.search-box-clear:hover{color:var(--text-primary);border-color:var(--accent-main);background:var(--glass-bg-hover)}
.search-box-clear:active{transform:scale(.96);background:var(--glass-bg)}
.search-box-clear:focus-visible{outline:3px solid var(--accent-main);outline-offset:3px;position:relative;z-index:2}
.search-box-clear:focus:not(:focus-visible){outline:none}
.search-box-clear:disabled{opacity:.55;cursor:not-allowed}
@media(max-width:560px){.search-box-clear{min-width:2.75rem;min-height:2.75rem}}
@media(max-width:420px){.search-box-clear{padding:.4rem;min-width:2.6rem;min-height:2.6rem}}
@media(prefers-reduced-motion:reduce){.search-box-clear{transition:none!important;transform:none!important}}
@media(prefers-contrast:more){.search-box-clear{border-width:2px;font-weight:800}}
@media(forced-colors:active){.search-box-clear{border:1px solid ButtonText;color:ButtonText;forced-color-adjust:auto}.search-box-clear:focus-visible{outline:3px solid Highlight}.search-box-clear:hover{background:Highlight;color:HighlightText}}

      
.search-box-clear{position:relative;z-index:1}
.search-box-clear svg{pointer-events:none;stroke-width:2.2}
.search-box-clear:hover{filter:brightness(1.05)}
.search-box-clear:active{transform:scale(.97)}
.search-box-clear:focus-visible{box-shadow:0 0 0 2px var(--bg-main)}
.search-box-clear[aria-label]{user-select:none}
.search-box-clear:disabled{pointer-events:none;opacity:.5}
@media(min-width:900px){.search-box-clear{min-width:2.7rem;min-height:2.7rem}}
@media(max-width:480px){.search-box-clear{min-width:2.75rem;min-height:2.75rem}}
@media(max-width:360px){.search-box-clear{padding:.35rem}}
@media(prefers-reduced-motion:reduce){.search-box-clear{transition:none!important;transform:none!important}}
@media(prefers-contrast:more){.search-box-clear{border-width:2px;font-weight:800}}
@media(forced-colors:active){.search-box-clear{forced-color-adjust:auto;border:1px solid ButtonText;color:ButtonText}}

/* Search controls communicate focus, entered state and reset affordance clearly. */
.input-field:focus-visible { outline: 3px solid var(--accent-main); outline-offset: 2px; }
.input-field:not(:placeholder-shown) { border-color: var(--accent-main); }
.search-box-clear { border: 1px solid var(--border-main); border-radius: .65rem; background: var(--glass-bg); }
.search-box-clear[aria-label] { color: var(--text-secondary); }
.search-box-clear:focus-visible { background: var(--accent-light); box-shadow: 0 0 0 2px var(--bg-main); }
@media (max-width: 560px) {
  .input-field { font-size: 1rem; }
  .search-box-clear { min-width: 2.75rem; min-height: 2.75rem; }
}
@media (prefers-reduced-motion: reduce) { .search-box-clear { transition: none !important; } }

.search-box-clear:focus{outline-offset:3px}
.search-box-clear svg{display:block}
.search-box-clear:hover svg{color:var(--accent-main)}
.search-box-clear:active svg{opacity:.8}
.search-box-clear:disabled{cursor:not-allowed}
@media(min-width:768px){.search-box-clear{min-width:2.65rem;min-height:2.65rem}}
@media(max-width:360px){.search-box-clear{padding:.35rem}}
@media(prefers-reduced-motion:reduce){.search-box-clear:active{transform:none}}
@media(prefers-contrast:more){.search-box-clear{border-width:2px}}
@media(forced-colors:active){.search-box-clear:focus-visible{outline:3px solid Highlight}}

.search-box-clear:focus-visible{outline-style:solid}
.search-box-clear:hover{cursor:pointer}
.search-box-clear svg{flex-shrink:0}
`}</style>
      <form onSubmit={handleSearch} style={{ position: 'relative', width: '100%' }}>
        <div
          style={{
            position: 'absolute',
            left: isLarge ? '1.5rem' : '1.25rem',
            top: '50%',
            transform: 'translateY(-50%)',
            color: isFocused ? 'var(--accent-main)' : 'var(--text-tertiary)',
            transition: 'color 0.3s ease',
            pointerEvents: 'none',
          }}
        >
          <Search size={isLarge ? 24 : 20} strokeWidth={2.5} aria-hidden="true" />
        </div>
        <label htmlFor="civic-service-search" className="sr-only">{placeholder}</label>
        <input
          id="civic-service-search"
          type="text"
          aria-label={placeholder}
          aria-describedby="civic-service-search-help"
          className="input-field"
          placeholder={placeholder}
          value={currentQuery}
          onChange={handleInputChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={{
            padding: isLarge ? '1.25rem 1.5rem 1.25rem 4rem' : '0.875rem 1rem 0.875rem 3.5rem',
            fontSize: isLarge ? '1.125rem' : '1rem',
            paddingRight: isLarge ? '14.5rem' : '11.5rem',
          }}
        />
        <div
          style={{
            position: 'absolute',
            right: '0.375rem',
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          {currentQuery && (
            <button type="button" onClick={() => {
              setQueryValue('');
              voice.setTranscriptDraft('');
            }}
              aria-label="Clear service search" title="Clear search"
              className="search-box-clear"
              style={{display:'inline-flex',alignItems:'center',justifyContent:'center',
                minWidth:'2.5rem',minHeight:'2.5rem',padding:'.45rem',borderRadius:'999px',
                border:'1px solid var(--border-light)',background:'var(--glass-bg)',
                color:'var(--text-secondary)',cursor:'pointer'}}>
              <X size={16} aria-hidden="true"/>
            </button>
          )}
          <VoiceMicButton
            isListening={voice.isListening}
            supported={voice.supported}
            onClick={handleMicClick}
            size={isLarge ? 20 : 17}
            labelStart="Voice search (optional)"
            labelStop="Stop voice search"
            style={{
              padding: isLarge ? '0.62rem' : '0.45rem',
            }}
          />
          <button
            type="submit"
            className="btn-primary"
            style={{
              padding: isLarge ? '0.75rem 1.25rem' : '0.5rem 1rem',
              fontSize: isLarge ? '1rem' : '0.875rem',
              borderRadius: 'var(--radius-full)',
              boxShadow: isFocused ? '0 0 15px var(--glass-bg-hover)' : 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <span style={{ fontWeight: '600' }}>Search</span>
            {isLarge && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </div>
      </form>

      <p id="civic-service-search-help" className="sr-only">Enter a service name, department, scheme, or a few words describing what you need.</p>
      <VoiceSearchPanel
        voice={voice}
        isOpen={voicePanelOpen}
        submitLabel="Search"
        onClose={() => setVoicePanelOpen(false)}
        onSubmitQuery={(cleanText) => {
          setQueryValue(cleanText);
          setVoicePanelOpen(false);
          submitQuery(cleanText);
        }}
        onSelectService={(match) => {
          const name = match?.service?.name;
          if (name) {
            voice.setTranscriptDraft(name);
            setQueryValue(name);
          }
        }}
      />
    </div>
  );
};

export default SearchBox;
