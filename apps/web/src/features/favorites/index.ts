// API công khai của tính năng (ADR-0016): trang ở app/ và tính năng khác chỉ import qua file này.
export { StockAlert } from './components/lazy-stock-alert.tsx'
export { FavoriteButton } from './components/favorite-button.tsx'
export { useFavorites } from './api/use-favorite-list.ts'
export { useFavoriteSlugs } from './api/use-favorites.ts'
export { ResumeFavorite } from './components/resume-favorite.tsx'
