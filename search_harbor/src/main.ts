import {Screen} from './panel'
export {Screen}
export function registerToolPkg(){
 const route='toolpkg:local.operit.search_harbor:ui:harbor',title={zh:'拾光 · 综合搜索',en:'Search Harbor'}
 ToolPkg.registerUiRoute({id:'harbor',route,runtime:'compose_dsl',screen:Screen,title})
 ToolPkg.registerNavigationEntry({id:'harbor_side',surface:'main_sidebar_plugins',route,title,icon:'Search',order:17})
 ToolPkg.registerNavigationEntry({id:'harbor_box',surface:'toolbox',route,title,icon:'Search',order:47})
}
