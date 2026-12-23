export const SEARCH_EVENT = 'app:search';
export const openSearch = (): void => void window.dispatchEvent(new Event(SEARCH_EVENT));
