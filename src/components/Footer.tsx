import React from 'react';
import { LogoIcon } from './LogoIcon';
import { XIcon, X_URL } from './XIcon';
import { ContractAddress } from './ContractAddress';
import type { ModalView } from './Navbar';
import { ELYSIUM_MAINNET } from '../lib/elysiumRpc';
import { routeHref } from '../lib/appUrl';

interface FooterProps {
  onOpenModal: (view: ModalView) => void;
}

export function Footer({ onOpenModal }: FooterProps) {
  return (
    <footer className="bg-[#F5F5F5] px-6 py-12 border-t border-black/10">
      <div className="max-w-[88rem] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <LogoIcon className="w-6 h-6 text-black" />
          <span className="text-lg font-medium tracking-tight text-black">
            SOLVER
          </span>
          <span className="text-sm text-black/50">
            · sUSD on Elysium Mainnet
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-black/65">
          <a
            href="#network"
            className="hover:text-black transition-colors duration-200 whitespace-nowrap"
          >
            Network
          </a>
          <a
            href={routeHref('features')}
            className="hover:text-black transition-colors duration-200 whitespace-nowrap"
          >
            Features
          </a>
          <a
            href={ELYSIUM_MAINNET.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-black transition-colors duration-200 whitespace-nowrap"
          >
            Elysium Explorer
          </a>
          <ContractAddress variant="footer" />
          <a
            href={X_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-black transition-colors duration-200 whitespace-nowrap"
          >
            <XIcon className="w-3.5 h-3.5" /> Follow on X
          </a>
          <button
            type="button"
            onClick={() => onOpenModal('terms')}
            className="hover:text-black transition-colors duration-200 cursor-pointer whitespace-nowrap"
          >
            Terms
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('privacy')}
            className="hover:text-black transition-colors duration-200 cursor-pointer whitespace-nowrap"
          >
            Privacy
          </button>
          <span className="text-black/45 whitespace-nowrap">
            © 2026 SOLVER
          </span>
        </div>
      </div>
    </footer>
  );
}
