// Only public builds inject content-addressed paths. Local tools and test
// scenes can still load the same files directly from dist/.
const paths=typeof __GAME_ASSETS__==='undefined'?{}:__GAME_ASSETS__;
export const assetUrl=name=>paths[name]??name;
