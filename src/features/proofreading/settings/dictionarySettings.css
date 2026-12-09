/* Shadow Dictionary settings only. No manuscript HTML is changed. */
.spd-page {
  --spd-bg: var(--shadow-bg-page, #f6f6f8);
  --spd-surface: var(--shadow-bg-surface, #fff);
  --spd-soft: var(--shadow-bg-soft, #f5f5f7);
  --spd-fg: var(--shadow-text-primary, #222);
  --spd-muted: var(--shadow-text-secondary, #6e6e76);
  --spd-border: var(--shadow-border, #e7e7eb);
  --spd-selection: #7951ca;
  --spd-selection-border: #9474d4;
  --spd-feature: #f1eef8;
  --spd-primary: #ffd43b;
  --spd-primary-fg: #222;
  min-height: 100%; display: flex; flex-direction: column;
  color: var(--spd-fg); background: var(--spd-bg); font-size: 14px;
  line-height: 1.55; overflow-wrap: anywhere; box-sizing: border-box;
}
.spd-page *, .spd-page *::before, .spd-page *::after { box-sizing: border-box; }
.spd-header, .spd-footer { position: sticky; z-index: 2; background: var(--spd-surface); padding: 8px 12px; display: flex; gap: 8px; align-items: center; }
.spd-header { top: 0; border-bottom: 1px solid var(--spd-border); }
.spd-header h1 { flex: 1; min-width: 0; font-size: 17px; font-weight: 550; margin: 0; }
.spd-footer { bottom: 0; border-top: 1px solid var(--spd-border); flex-direction: column; align-items: stretch; padding: 10px 16px max(12px, env(safe-area-inset-bottom)); }
.spd-body { display: grid; gap: 12px; padding: 12px 12px 24px; width: 100%; max-width: 720px; align-self: center; }
.spd-section { display: grid; gap: 12px; padding: 14px; border: 1px solid var(--spd-border); border-radius: 15px; background: var(--spd-surface); min-width: 0; }
.spd-section-heading { display: flex; align-items: center; gap: 9px; min-width: 0; }
.spd-section-heading > div { min-width: 0; }
.spd-section h2 { font-size: 14px; line-height: 1.55; font-weight: 550; margin: 0; }
.spd-heading-icon { display: inline-flex; flex: 0 0 24px; width: 24px; height: 28px; align-items: center; justify-content: center; color: var(--spd-muted); }
.spd-featured-icon { flex-basis: 34px; height: 34px; border-radius: 10px; background: var(--spd-feature); color: var(--spd-selection); }
.spd-muted, .spd-choice small { font-size: 12px; line-height: 1.55; color: var(--spd-muted); margin: 0; display: block; font-weight: 400; }
.spd-language-list, .spd-options, .spd-row-list { border: 0; padding: 0; margin: 0; display: grid; min-width: 0; gap: 8px; }
.spd-choice { position: relative; display: flex; align-items: center; gap: 10px; min-height: 44px; min-width: 0; cursor: pointer; color: var(--spd-fg); font-weight: 400; }
.spd-choice-box { border: 1px solid var(--spd-border); border-radius: 10px; background: var(--spd-surface); padding: 10px 11px; }
.spd-choice-box.is-selected { border-color: var(--spd-selection-border); /* No selected background tint. */ }
.spd-choice-input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; padding: 0; }
.spd-choice:focus-within:has(.spd-choice-input:focus-visible) { outline: 2px solid var(--spd-selection); outline-offset: 2px; border-radius: 8px; }
.spd-choice-input:focus-visible ~ .spd-tick { outline: 2px solid var(--spd-selection); outline-offset: 3px; }
.spd-choice-copy { flex: 1; min-width: 0; display: grid; gap: 2px; }
.spd-choice-title { font-size: 13px; line-height: 1.5; font-weight: 500; color: var(--spd-fg); }
.spd-tick { display: inline-flex; flex: 0 0 19px; width: 19px; height: 19px; border-radius: 50%; border: 1px solid #b9b9c1; align-items: center; justify-content: center; color: transparent; }
.spd-choice-input:checked ~ .spd-tick { background: var(--spd-selection); border-color: var(--spd-selection); color: #fff; }
.spd-language-logo { width: 36px; height: 36px; display: grid; place-items: center; flex-shrink: 0; border-radius: 8px; background: var(--spd-soft); color: var(--spd-muted); font-weight: 500; font-size: 18px; }
.spd-option-icon, .spd-style-symbol { flex-shrink: 0; color: var(--spd-muted); }
.spd-style-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
.spd-style-grid .spd-choice { display: grid; grid-template-columns: 1fr auto; align-content: center; align-items: center; column-gap: 6px; row-gap: 5px; min-height: 66px; }
.spd-style-grid .spd-choice-copy { grid-column: 1 / -1; grid-row: 2; }
.spd-style-grid .spd-tick { grid-column: 2; grid-row: 1; }
.spd-row-list { gap: 0; }
.spd-row-list > .spd-choice { padding: 8px 0; }
.spd-row-list > .spd-choice + .spd-choice { border-top: 1px solid var(--spd-border); }
.spd-preview { display: grid; gap: 8px; background: var(--spd-soft); border-radius: 10px; padding: 12px; }
.spd-preview-line { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 16px; line-height: 2.1; }
.spd-mark { --mark: #b64b4b; --mark-bg: rgba(182,75,75,.19); }
.spd-grammar { --mark: #4777b4; --mark-bg: rgba(71,119,180,.18); }
.spd-unknown { --mark: #a27816; --mark-bg: rgba(234,179,8,.22); }
.spd-wave, .spd-straight { text-decoration-line: underline; text-decoration-color: var(--mark); text-decoration-thickness: 1.5px; text-underline-offset: 4px; text-decoration-skip-ink: none; }
.spd-wave { text-decoration-style: wavy; }
.spd-straight { text-decoration-style: solid; }
.spd-highlight { background: var(--mark-bg); border-radius: 3px; }
.spd-preview-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11px; color: var(--spd-muted); }
.spd-preview-legend > span { display: inline-flex; align-items: baseline; gap: 5px; }
.spd-preview-legend i { display: inline-block; flex: 0 0 7px; width: 7px; height: 7px; border-radius: 50%; background: var(--mark); }
.spd-more { gap: 0; padding: 0 14px; }
.spd-details + .spd-details { border-top: 1px solid var(--spd-border); }
.spd-details summary { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 9px 0; cursor: pointer; list-style: none; color: var(--spd-muted); }
.spd-details summary::-webkit-details-marker { display: none; }
.spd-details summary > span { flex: 1; color: var(--spd-fg); font-size: 13px; font-weight: 500; }
.spd-details[open] .spd-chevron { transform: rotate(90deg); }
.spd-detail-body { display: grid; gap: 10px; padding: 0 0 14px; min-width: 0; }
.spd-privacy { display: flex; align-items: center; justify-content: center; gap: 7px; color: var(--spd-muted); font-size: 11px; margin: 0; text-align: center; }
.spd-privacy svg { flex-shrink: 0; }
.spd-line { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
.spd-line > * { flex: 1; min-width: 0; }
.spd-personal label { display: grid; gap: 4px; font-size: 12px; color: var(--spd-muted); }
.spd-page button, .spd-page input:not([type=radio]):not([type=checkbox]), .spd-page select { font: inherit; color: inherit; border: 1px solid var(--spd-border); border-radius: 9px; padding: 8px 12px; min-height: 44px; background: var(--spd-surface); max-width: 100%; }
.spd-page input:not([type=radio]):not([type=checkbox]), .spd-page select { width: 100%; }
.spd-page button { cursor: pointer; font-size: 13px; font-weight: 500; }
.spd-page .spd-primary { background: var(--spd-primary); color: var(--spd-primary-fg); border-color: transparent; }
.spd-page .spd-secondary { color: var(--spd-fg); background: var(--spd-surface); border-color: var(--spd-border); }
.spd-page .spd-icon-button { flex: 0 0 44px; display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; padding: 0; background: transparent; border: 0; color: var(--spd-muted); }
.spd-page .spd-back { color: var(--spd-fg); }
.spd-page button:disabled { opacity: .48; cursor: default; }
.spd-page :focus-visible { outline: 2px solid var(--spd-selection); outline-offset: 2px; }
.spd-add input { flex: 2; min-width: 120px; }
.spd-word-list { max-height: 280px; overflow: auto; }
.spd-word, .spd-version { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 5px 0; border-bottom: 1px solid var(--spd-border); }
.spd-word span, .spd-version span { min-width: 0; overflow-wrap: anywhere; }
.spd-version span:last-child { font-size: 12px; color: var(--spd-muted); text-align: right; }
.spd-message { margin: 0; font-size: 12px; color: var(--spd-muted); }
.spd-page .spd-word button { font-size: 12px; flex-shrink: 0; }
.spd-footer .spd-line { width: 100%; max-width: 720px; align-self: center; }
.spd-footer .spd-message { text-align: center; }
.spd-dialog { position: fixed; inset: 0; margin: auto; width: min(390px,calc(100% - 32px)); max-height: calc(100% - 32px); padding: 22px 18px 18px; overflow: auto; color: var(--spd-fg); background: var(--spd-surface); border: 1px solid var(--spd-border); border-radius: 20px; text-align: center; }
.spd-dialog::backdrop { background: rgba(20,18,28,.46); }
.spd-page .spd-dialog-close { position: absolute; top: 6px; right: 6px; }
.spd-help-art { position: relative; display: grid; place-items: center; width: 74px; height: 74px; margin: 5px auto 13px; border-radius: 20px; color: var(--spd-selection); background: var(--spd-feature); }
.spd-help-art > span { position: absolute; right: -3px; bottom: -3px; display: grid; place-items: center; width: 25px; height: 25px; border-radius: 50%; background: var(--spd-selection); color: white; border: 2px solid var(--spd-surface); }
.spd-dialog h2 { font-size: 17px; font-weight: 600; margin: 0 0 5px; }
.spd-help-intro { margin: 0 0 15px; color: var(--spd-muted); font-size: 13px; }
.spd-help-features { display: grid; gap: 12px; text-align: start; padding: 13px; border-radius: 12px; background: var(--spd-soft); }
.spd-help-feature { display: flex; align-items: center; gap: 10px; }
.spd-help-icon { flex: 0 0 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: var(--spd-selection); background: var(--spd-feature); }
.spd-page .spd-got-it { width: 100%; margin-top: 15px; }
.dark .spd-page, [data-theme=dark] .spd-page, .spd-page[data-theme=dark] {
  --spd-bg: var(--shadow-bg-page,#17191e); --spd-surface: var(--shadow-bg-surface,#21242a); --spd-soft: var(--shadow-bg-soft,#2c3038); --spd-fg: var(--shadow-text-primary,#f4f4f5); --spd-muted: var(--shadow-text-secondary,#b3b8c4); --spd-border: var(--shadow-border,#3d414b); --spd-selection:#9270e0; --spd-selection-border:#a98ae8; --spd-feature:#30283e;
}
.dark .spd-mark, [data-theme=dark] .spd-mark { --mark:#ff9292; }
.dark .spd-grammar, [data-theme=dark] .spd-grammar { --mark:#91b8ff; }
.dark .spd-unknown, [data-theme=dark] .spd-unknown { --mark:#f1c45b; }
@media(min-width:620px) { .spd-body { padding:16px 20px 28px; } .spd-language-list { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media(max-width:340px) { .spd-body { padding-inline:8px; } .spd-section { padding:11px; } .spd-style-grid .spd-choice { padding-inline:8px; } }
@media(forced-colors:active) { .spd-choice-input:checked ~ .spd-tick { background:Highlight; color:HighlightText; border-color:Highlight; forced-color-adjust:none; } .spd-choice-box.is-selected { border-color:Highlight; } }
