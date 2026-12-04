import { XIcon, X_URL } from './XIcon';
import React from 'react';
import { LogoIcon } from './LogoIcon';
import { APP_URL, routeHref } from '../lib/appUrl';

export type ModalView =
  | 'wallet'
  | 'join'
  | 'discover'
  | 'commerce'
  | 'help'
  | 'news'
  | 'terms'
  | 'privacy'
  | null;

interface NavbarProps {
  onOpenModal: (view: ModalView) => void;
}

export function Navbar({ onOpenModal }: NavbarProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="absolute top-0 left-0 right-0 z-20 px-6 py-5"
    >
      <div className="max-w-[88rem] mx-auto flex items-center justify-between gap-8">
        <a
          href="#top"
          className="flex items-center gap-2.5 text-black whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-md"
        >
          <LogoIcon className="w-7 h-7 text-black" />
          <span className="text-2xl font-medium tracking-tight text-black">
            SOLVER
          </span>
        </a>

        <div className="hidden md:flex items-center gap-8">
          <a
            href={routeHref('stake')}
            className="text-base text-gray-700 hover:text-black font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded"
          >
            Stake
          </a>
          <a
            href={routeHref('ecosystem')}
            className="text-base text-gray-700 hover:text-black font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded"
          >
            Ecosystem
          </a>
          <a
            href={routeHref('features')}
            className="text-base text-gray-700 hover:text-black font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded"
          >
            Features
          </a>
          <button
            type="button"
            onClick={() => onOpenModal('help')}
            className="text-base text-gray-700 hover:text-black font-medium transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded"
          >
            Help
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('news')}
            className="text-base text-gray-700 hover:text-black font-medium transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded"
          >
            News
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
        <a
          href={X_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="SOLVER on X"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full text-black hover:bg-black/5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
        >
          <XIcon className="w-[18px] h-[18px]" />
        </a>
        <a
          href={APP_URL}
          className="bg-black text-white text-base font-medium px-7 py-2.5 rounded-full hover:bg-gray-800 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
        >
          Open App
        </a>
        </div>
      </div>
    </nav>
  );
}
