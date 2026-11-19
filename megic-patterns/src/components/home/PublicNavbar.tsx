import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MenuIcon, XIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { EASE_OUT } from '../../utils/motion';
import { firstName } from '../../utils/validation';
import { Logo } from '../shell/Logo';
import { Avatar, initialsOf } from '../ui/Avatar';
import { Button } from '../ui/Button';

const links = [
{ label: 'Home', id: 'top' },
{ label: 'Services', id: 'services' },
{ label: 'Doctors', id: 'doctors' },
{ label: 'Clinics', id: 'clinics' },
{ label: 'Contact', id: 'contact' }];


export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { patient, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const goTo = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    setOpen(false);
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: id } });
      return;
    }
    if (id === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });else
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const authActions = patient ?
  <div className="flex items-center gap-2">
      <Link to="/app" className="flex h-11 items-center gap-2 rounded-lg pl-1 pr-3 text-sm font-semibold text-ink-900 hover:bg-canvas">
        <Avatar initials={initialsOf(patient.name)} size="sm" />
        <span className="whitespace-nowrap">{firstName(patient.name)} · My account</span>
      </Link>
      <Button variant="ghost" size="sm" onClick={signOut}>
        Sign out
      </Button>
    </div> :

  <div className="flex items-center gap-2">
      <Button variant="outline" onClick={() => navigate('/login')}>
        Log in
      </Button>
      <Button onClick={() => navigate('/register')}>Register</Button>
    </div>;


  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="rounded-lg" onClick={(e) => goTo(e, 'top')} aria-label="MediLink home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {links.map((l) =>
          <a
            key={l.id}
            href={`/#${l.id}`}
            onClick={(e) => goTo(e, l.id)}
            className="flex h-10 items-center rounded-lg px-3 text-sm font-medium text-ink-600 transition-colors duration-150 hover:bg-canvas hover:text-ink-900">
            
              {l.label}
            </a>
          )}
        </nav>
        <div className="ml-auto hidden lg:block">{authActions}</div>
        <button
          type="button"
          className="ml-auto grid h-11 w-11 place-items-center rounded-lg text-ink-700 hover:bg-canvas lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}>
          
          {open ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open &&
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="absolute inset-x-0 top-16 border-b border-line bg-white px-4 pb-5 pt-2 shadow-pop lg:hidden">
          
            <nav aria-label="Main mobile" className="flex flex-col">
              {links.map((l) =>
            <a key={l.id} href={`/#${l.id}`} onClick={(e) => goTo(e, l.id)} className="flex h-12 items-center rounded-lg px-3 text-base font-medium text-ink-800 hover:bg-canvas">
                  {l.label}
                </a>
            )}
            </nav>
            <div className="mt-3 border-t border-line pt-4">
              {patient ?
            authActions :

            <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => navigate('/login')}>
                    Log in
                  </Button>
                  <Button onClick={() => navigate('/register')}>Register</Button>
                </div>
            }
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </header>);

}