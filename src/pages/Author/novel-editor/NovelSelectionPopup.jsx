import { createPortal } from 'react-dom'
import { Bold, Italic, AlignLeft, AlignCenter, AlignRight } from 'lucide-react'

export default function NovelSelectionPopup({ position, onPrepare, onCommand, bold, italic, alignment, labels }) {
  if (!position || typeof document === 'undefined') return null
  const tools = [
    ['bold', Bold, bold, labels?.bold || 'Bold'],
    ['italic', Italic, italic, labels?.italic || 'Italic'],
    ['justifyLeft', AlignLeft, alignment === 'left', 'Align left'],
    ['justifyCenter', AlignCenter, alignment === 'center', 'Align center'],
    ['justifyRight', AlignRight, alignment === 'right', 'Align right'],
  ]
  return createPortal(
    <div data-novel-format-tool role="toolbar" aria-label="Text formatting"
      className="flex items-center justify-around rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] shadow-lg"
      style={{position:'fixed', left:position.x, top:position.y, width:position.width, height:48, zIndex:160, userSelect:'none', WebkitUserSelect:'none'}}>
      {tools.map(([command, Icon, active, label]) => <button key={command} type="button" aria-label={label} aria-pressed={active}
        className={`flex h-11 min-w-0 flex-1 items-center justify-center ${active ? 'text-[#FE526E]' : 'text-[var(--shadow-text-primary)]'}`}
        onPointerDown={onPrepare} onMouseDown={e => e.preventDefault()} onClick={() => onCommand(command)}>
        <Icon size={19} strokeWidth={1.8}/>
      </button>)}
    </div>, document.body)
}
