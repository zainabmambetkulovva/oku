'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { useHydrated } from '@/lib/use-hydrated';
import { cartCount, useCart } from '@/store/cart';
import { useFavorites } from '@/store/favorites';
import { CartIcon, HeartIcon, SearchIcon } from '../ui/icons';
import { AccountMenu } from './account-menu';
import { SearchOverlay } from './search-overlay';

function CountBadge({ value }: { value: number }) {
  const [bump, setBump] = useState(false);
  const previous = useRef(value);
  useEffect(() => {
    if (value > previous.current) {
      setBump(true);
      const timer = setTimeout(() => setBump(false), 400);
      previous.current = value;
      return () => clearTimeout(timer);
    }
    previous.current = value;
  }, [value]);

  if (value === 0) return null;
  return (
    <span
      className={`absolute -top-1 -right-1 grid min-w-[1.1rem] place-items-center rounded-full bg-cocoa px-1 text-[0.6rem] leading-[1.1rem] font-bold text-milk ${bump ? 'animate-bump' : ''}`}
      data-testid="count-badge"
    >
      {value > 99 ? '99+' : value}
    </span>
  );
}

/** Поиск, избранное, корзина и кабинет в шапке. */
export function HeaderActions() {
  const t = useTranslations('nav');
  const hydrated = useHydrated();
  const cart = useCart((state) => cartCount(state.items));
  const favorites = useFavorites((state) => state.items.length);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const iconButton =
    'relative grid size-10 place-items-center rounded-full text-cocoa transition hover:bg-cocoa-100';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1">
      <button
        type="button"
        className={iconButton}
        onClick={() => setSearchOpen(true)}
        aria-label={t('search')}
        aria-haspopup="dialog"
      >
        <SearchIcon />
      </button>
      {searchOpen && <SearchOverlay onClose={closeSearch} />}
      <Link href="/favorites" className={`${iconButton} hidden sm:grid`}>
        <span className="sr-only">{t('favorites')}</span>
        <HeartIcon />
        {hydrated && <CountBadge value={favorites} />}
      </Link>
      <Link href="/cart" className={iconButton} data-testid="header-cart">
        <span className="sr-only">{t('cart')}</span>
        <CartIcon />
        {hydrated && <CountBadge value={cart} />}
      </Link>
      <AccountMenu
        className={`${iconButton} hidden sm:grid xl:ml-2 xl:inline-flex xl:h-11 xl:w-auto xl:items-center xl:gap-2 xl:bg-gradient-to-r xl:from-[#c8955a] xl:via-[#a8683a] xl:to-[#6b3f26] xl:px-5 xl:text-sm xl:font-semibold xl:text-milk xl:shadow-[0_10px_22px_-10px_rgb(107_63_38/0.8)] xl:hover:bg-transparent xl:hover:brightness-110`}
      />
    </div>
  );
}
