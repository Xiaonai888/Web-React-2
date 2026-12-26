export const characterMenuPath='/author/page/character-registration/menu'
export const characterTrashPath=`${characterMenuPath}/trash`
export function characterMenuActive(path){return path===characterMenuPath||path===characterTrashPath}
export function characterTrashBack(path){return path===characterTrashPath?characterMenuPath:'/author/page/character-registration'}
