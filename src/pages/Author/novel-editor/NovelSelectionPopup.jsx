import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Bold, Italic, AlignLeft, AlignCenter, AlignRight, Copy, Scissors, ClipboardPaste, TextCursorInput, MousePointer2, Type, ChevronLeft } from 'lucide-react'

// The same compact dark visual language as ChatStoryEditorPage MessageEditToolbar.
export default function NovelSelectionPopup({position,onPrepare,onCommand,bold,italic,alignment,labels}) {
  const [page,setPage]=useState('main')
  useEffect(()=>{setPage('main')},[position?.session,position?.mode])
  if(!position||typeof document==='undefined')return null
  const alignIcon=alignment==='center'?AlignCenter:alignment==='right'?AlignRight:AlignLeft
  const back=(to)=>({id:'back',Icon:ChevronLeft,label:'Back',navigate:to})
  const item=(id,Icon,label,active)=>({id,Icon,label,active})
  let tools
  if(position.mode==='cursor') tools=[item('select',TextCursorInput,'Select'),item('selectAll',MousePointer2,'Select all'),...(position.canPaste?[item('paste',ClipboardPaste,'Paste')]:[])]
  else if(page==='format')tools=[back('main'),item('bold',Bold,labels?.bold||'Bold',bold),item('italic',Italic,labels?.italic||'Italic',italic),{...item('align',alignIcon,'Align'),navigate:'align'}]
  else if(page==='align')tools=[back('format'),item('justifyLeft',AlignLeft,'Left',alignment==='left'),item('justifyCenter',AlignCenter,'Center',alignment==='center'),item('justifyRight',AlignRight,'Right',alignment==='right')]
  else tools=[item('copy',Copy,'Copy'),item('cut',Scissors,'Cut'),...(!position.all?[item('selectAll',MousePointer2,'Select all')]:[]),{...item('format',Type,'Format'),navigate:'format'}]
  return createPortal(<div data-novel-format-tool="true" role="toolbar" aria-label="Text actions"
    className="inline-flex min-h-[64px] items-stretch justify-center gap-[3px] rounded-[8px] bg-[#303033] px-2 py-1.5 shadow-lg"
    style={{position:'fixed',left:position.x+position.width/2,top:position.y,transform:'translateX(-50%)',maxWidth:position.width,zIndex:160,userSelect:'none',WebkitUserSelect:'none'}}>
    {tools.map(({id,Icon,label,active,navigate})=><button key={id} type="button" aria-label={label} aria-pressed={active===undefined?undefined:active}
      className={`flex w-[48px] min-w-0 shrink flex-col items-center justify-center gap-1 rounded-[6px] px-0 py-1.5 text-white active:bg-white/10 ${active?'bg-[#57575B]':''}`}
      onPointerDown={onPrepare} onMouseDown={event=>event.preventDefault()} onClick={()=>navigate?setPage(navigate):onCommand(id)}>
      <Icon size={19} strokeWidth={1.7}/><span className="max-w-full truncate whitespace-nowrap text-[9px] font-normal">{label}</span>
    </button>)}
  </div>,document.body)
}
