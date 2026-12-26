import { NavLink } from 'react-router-dom'
import { useDisplayTranslation, getDisplayLanguageId } from '../../../../utils/displayLanguage'
import { CR_ROOT, CR_PATH, crText } from '../../../../utils/characterRelationshipRules'
import { Menu } from 'lucide-react'
import { characterMenuPath } from '../../../../services/characterTrashNavigation.mjs'

// Match the main reader Footer: yellow active fill, dark outline, unchanged label color.
function CharactersIcon({ active }) {
  const stroke = active ? 'var(--shadow-accent-text)' : 'currentColor'
  const fill = active ? 'var(--shadow-accent)' : 'none'
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"
      stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" fill={fill} />
      <circle cx="9" cy="7" r="4" fill={fill} />
      <path d="M16 3.2a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.9" fill="none" />
    </svg>
  )
}

function RelationshipsIcon({ active }) {
  const stroke = active ? 'var(--shadow-accent-text)' : 'currentColor'
  const fill = active ? 'var(--shadow-accent)' : 'none'
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"
      stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 8v4M5 16v-4h14v4" fill="none" />
      <rect x="9" y="2" width="6" height="6" rx="1" fill={fill} />
      <rect x="2" y="16" width="6" height="6" rx="1" fill={fill} />
      <rect x="16" y="16" width="6" height="6" rx="1" fill={fill} />
    </svg>
  )
}

function MenuIcon({ active }) {
  return (
    <Menu
      size={21}
      strokeWidth={1.9}
      color={active ? 'var(--shadow-accent)' : 'currentColor'}
    />
  )
}

const NAV = [
  { to: CR_ROOT, key: 'characters', Icon: CharactersIcon },
  { to: CR_PATH, key: 'relationships', Icon: RelationshipsIcon },
  { to: characterMenuPath, key: 'menu', Icon: MenuIcon },
]

// Keep the registration footer below editor/purchase dialogs, not the main footer's z-index.
export default function CharacterRegistrationFooter() {
  useDisplayTranslation()
  const text = crText(getDisplayLanguageId())
  return (
    <footer className="app-nav" aria-label={text('relationships')} style={{
      position: 'fixed', bottom: 0, left: 0, right: 0,
      background: 'var(--shadow-nav-bg)',
      borderTop: '1px solid var(--shadow-border)',
      boxShadow: '0 -2px 12px rgba(0,0,0,0.08)',
      zIndex: 40,
      paddingTop: '4px',
      paddingBottom: 'calc(4px + env(safe-area-inset-bottom, 0px))',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      transition: 'transform 0.2s ease-out, background-color 0.2s ease, border-color 0.2s ease',
    }}>
      <nav style={{
        display: 'flex', justifyContent: 'space-around', alignItems: 'center',
        maxWidth: '480px', margin: '0 auto', padding: '0 8px',
      }}>
        {NAV.map(({ to, key, Icon }) => (
          <NavLink key={to} to={to} end={key !== 'menu'} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', width: '56px', minHeight: '40px',
            textDecoration: 'none', gap: '2px', color: 'var(--shadow-icon)',
          }}>
            {({ isActive }) => (
              <>
                <Icon active={isActive} />
                <span style={{
                  fontSize: '10px', lineHeight: 1.15,
                  fontWeight: isActive ? 500 : 400,
                  color: 'var(--shadow-text-primary)', whiteSpace: 'nowrap',
                }}>{key === 'menu'
  ? (['km', 'kh'].includes(getDisplayLanguageId()) ? 'ម៉ឺនុយ' : 'Menu')
  : text(key)}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </footer>
  )
}
