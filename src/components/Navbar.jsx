import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Shield,
  Menu,
  X,
  User,
  Sun,
  Moon,
  WifiOff,
  PhoneCall,
  Mic,
  ChevronRight,
  LogOut,
  Home,
  BookOpen,
  MapPin,
  FileText,
  Users,
  Bot,
  Bookmark,
  UserCircle,
  Settings,
  AlertTriangle,
  Navigation,
  Droplets,
  KeyRound,
  Store,
  Trees,
  GitCompare,
  Calendar,
  HelpCircle,
  School,
  ReceiptText,
  Gift,
  Database,
  Building2,
  Route,
  Lightbulb,
  Leaf,
  ShieldAlert,
  ShieldCheck,
  GitFork,
  Scale,
  BarChart2,
  HeartHandshake,
  Volume2,
  Recycle,
  HeartPulse,
  Zap,
  GraduationCap,
  FolderLock,
  ClipboardList,
  FileSearch,
  Captions,
  Compass,
  Landmark,
  Radio,
  Languages,
  MonitorCheck,
  EyeOff,
  Globe2,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { can } from '../services/accessControl';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useNetwork } from '../context/NetworkContext';
import { logDiagnostic } from '../utils/diagnostics';

import LanguageSwitcher from './LanguageSwitcher';
import PlainLanguageToggle from './common/PlainLanguageToggle';
import FocusModeNavToggle from './common/FocusModeNavToggle';
import OfflineCacheStatusModal from './common/OfflineCacheStatusModal';
import EmergencyHelplineModal from './emergency/EmergencyHelplineModal';
import VoiceSearchInput from './common/VoiceSearchInput';
import MultilingualVoiceNavigationModal from './navigation/MultilingualVoiceNavigationModal';

const Navbar = ({ initialOpen = false, defaultOpen } = {}) => {
  const [isOpen, setIsOpen] = useState(
    defaultOpen !== undefined ? defaultOpen : initialOpen
  );

  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [showSosModal, setShowSosModal] = useState(false);
  const [showVoiceNavModal, setShowVoiceNavModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);

  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const { isOnline } = useNetwork();

  const navigate = useNavigate();
  const { pathname } = useLocation();

  const isServiceDetail = /^\/services\/[^/]+/.test(pathname);

  // Normalize paths to avoid trailing-slash inconsistencies.
  const normalizePath = useCallback((path) => {
    if (path.length > 1 && path.endsWith('/')) {
      return path.slice(0, -1);
    }

    return path;
  }, []);

  const normalizedPath = normalizePath(pathname);

  // Active navigation state.
  const isNavActive = useCallback(
    (target) => {
      const normalizedTarget = normalizePath(target);

      if (normalizedTarget === '/services') {
        return (
          normalizedPath === '/services' ||
          isServiceDetail
        );
      }

      if (normalizedTarget === '/nearby') {
        return (
          normalizedPath === '/nearby' ||
          normalizedPath === '/nearby-offices'
        );
      }

      if (normalizedTarget === '/early-intervention-directory') {
        return (
          normalizedPath === '/early-intervention-directory' ||
          normalizedPath === '/services/early-intervention-directory'
        );
      }

      if (normalizedTarget === '/public-health-insurance-guide') {
        return (
          normalizedPath === '/public-health-insurance-guide' ||
          normalizedPath === '/services/public-health-insurance-guide'
        );
      }

      if (normalizedTarget === '/product-recalls') {
        return (
          normalizedPath === '/product-recalls' ||
          normalizedPath === '/services/product-recalls'
        );
      }

      if (normalizedTarget === '/tenders') {
        return (
          normalizedPath === '/tenders' ||
          normalizedPath === '/tender-readiness'
        );
      }

      if (normalizedTarget === '/rental-checklist') {
        return (
          normalizedPath === '/rental-checklist' ||
          normalizedPath === '/rental-transition' ||
          normalizedPath === '/rental-records'
        );
      }

      if (normalizedTarget === '/address-change-planner') {
        return (
          normalizedPath === '/address-change-planner' ||
          normalizedPath === '/address-change' ||
          normalizedPath === '/move-planner'
        );
      }

      if (normalizedTarget === '/community-energy-simulator') {
        return (
          normalizedPath === '/community-energy-simulator' ||
          normalizedPath === '/energy-transition-simulator' ||
          normalizedPath === '/local-power-mix'
        );
      }

      if (normalizedTarget === '/water-commons-simulator') {
        return (
          normalizedPath === '/water-commons-simulator' ||
          normalizedPath === '/water-commons' ||
          normalizedPath === '/watershed-simulation'
        );
      }

      if (normalizedTarget === '/cyber-safety-escape-room') {
        return (
          normalizedPath === '/cyber-safety-escape-room' ||
          normalizedPath === '/defend-service-account' ||
          normalizedPath === '/cyber-escape-room'
        );
      }

      if (normalizedTarget === '/public-data-viz-challenge') {
        return (
          normalizedPath === '/public-data-viz-challenge' ||
          normalizedPath === '/data-visualisation-challenge' ||
          normalizedPath === '/data-viz-challenge'
        );
      }

      if (normalizedTarget === '/accessibility-caption-quest') {
        return (
          normalizedPath === '/accessibility-caption-quest' ||
          normalizedPath === '/notice-accessibility-quest' ||
          normalizedPath === '/caption-quest'
        );
      }

      if (normalizedTarget === '/accessibility-route-builder') {
        return (
          normalizedPath === '/accessibility-route-builder' ||
          normalizedPath === '/accessibility-route-challenge' ||
          normalizedPath === '/repair-public-journey'
        );
      }

      if (normalizedTarget === '/safe-migration-game') {
        return (
          normalizedPath === '/safe-migration-game' ||
          normalizedPath === '/safe-migration-planner' ||
          normalizedPath === '/migration-safety-game'
        );
      }

      if (normalizedTarget === '/continuity-planner') {
        return (
          normalizedPath === '/continuity-planner' ||
          normalizedPath.startsWith('/continuity-planner/') ||
          normalizedPath === '/incident-drills'
        );
      }

      if (normalizedTarget === '/rti-request-design-studio') {
        return (
          normalizedPath === '/rti-request-design-studio' ||
          normalizedPath === '/rti-design-studio' ||
          normalizedPath === '/rti-studio'
        );
      }

      if (normalizedTarget === '/counter-demand') {
        return (
          normalizedPath === '/counter-demand' ||
          normalizedPath === '/counter-demand-forecasting' ||
          normalizedPath === '/queue-staffing'
        );
      }

      if (normalizedTarget === '/ward-budget') {
        return (
          normalizedPath === '/ward-budget' ||
          normalizedPath === '/services/ward-budget-proposal' ||
          normalizedPath.startsWith('/ward-budget/')
        );
      }

      if (normalizedTarget === '/site-diary-investigator') {
        return (
          normalizedPath === '/site-diary-investigator' ||
          normalizedPath === '/public-works-investigator' ||
          normalizedPath === '/site-diary-game'
        );
      }

      if (normalizedTarget === '/federated-data') {
        return (
          normalizedPath === '/federated-data' ||
          normalizedPath === '/federated-civic-data'
        );
      }

      if (normalizedTarget === '/up-jan-sunwai') {
        return (
          normalizedPath === '/up-jan-sunwai' ||
          normalizedPath === '/jan-sunwai' ||
          normalizedPath === '/jan-sunwai-workspace' ||
          normalizedPath === '/public-hearings'
        );
      }

      if (normalizedTarget === '/public-hearing-roleplay-studio') {
        return (
          normalizedPath === '/public-hearing-roleplay-studio' ||
          normalizedPath === '/public-hearing-studio' ||
          normalizedPath === '/community-decision-roleplay'
        );
      }

      if (normalizedTarget === '/water-quality') {
        return (
          normalizedPath === '/water-quality' ||
          normalizedPath === '/water-quality-register' ||
          normalizedPath === '/services/water-quality-register' ||
          normalizedPath.startsWith('/water-quality/')
        );
      }

      if (normalizedTarget === '/water-standpost-repair') {
        return (
          normalizedPath === '/water-standpost-repair' ||
          normalizedPath === '/standpost-repair'
        );
      }

      if (normalizedTarget === '/open-contracting') {
        return (
          normalizedPath === '/open-contracting' ||
          normalizedPath === '/procurement-analytics' ||
          normalizedPath.startsWith('/open-contracting/')
        );
      }

      if (normalizedTarget === '/municipal-contract-monitor') {
        return (
          normalizedPath === '/municipal-contract-monitor' ||
          normalizedPath === '/contract-monitor' ||
          normalizedPath === '/contract-anomaly-simulator'
        );
      }

      if (normalizedTarget === '/road-safety') {
        return (
          normalizedPath === '/road-safety' ||
          normalizedPath === '/blackspots' ||
          normalizedPath.startsWith('/road-safety/')
        );
      }

      if (normalizedTarget === '/flood-board') {
        return (
          normalizedPath === '/flood-board' ||
          normalizedPath === '/up-floods' ||
          normalizedPath === '/waterlogging' ||
          normalizedPath.startsWith('/flood-board/')
        );
      }

      if (normalizedTarget === '/school-zone-safety') {
        return (
          normalizedPath === '/school-zone-safety' ||
          normalizedPath === '/school-safety' ||
          normalizedPath === '/up-school-safety' ||
          normalizedPath.startsWith('/school-zone-safety/')
        );
      }

      if (normalizedTarget === '/pedestrian-barrier-map') {
        return (
          normalizedPath === '/pedestrian-barrier-map' ||
          normalizedPath === '/accessible-routes' ||
          normalizedPath.startsWith('/pedestrian-barrier-map/')
        );
      }

      if (normalizedTarget === '/provenance') {
        return (
          normalizedPath === '/provenance' ||
          normalizedPath.startsWith('/provenance/') ||
          normalizedPath === '/lineage-explorer'
        );
      }

      if (normalizedTarget === '/admin') {
        return (
          normalizedPath === '/admin' ||
          normalizedPath.startsWith('/admin/')
        );
      }

      if (normalizedTarget === '/synthetic-datasets') {
        return (
          normalizedPath === '/synthetic-datasets' ||
          normalizedPath === '/dataset-generator'
        );
      }

      if (normalizedTarget === '/disability-benefit-simulator') {
        return (
          normalizedPath === '/disability-benefit-simulator' ||
          normalizedPath === '/disability-journey-simulator'
        );
      }

      if (normalizedTarget === '/disability-tax-deduction') {
        return (
          normalizedPath === '/disability-tax-deduction' ||
          normalizedPath === '/services/disability-tax-deduction'
        );
      }

      if (normalizedTarget === '/learn/facility-maintenance-priority') {
        return (
          normalizedPath === '/learn/facility-maintenance-priority' ||
          normalizedPath.startsWith('/learn/facility-maintenance-priority/')
        );
      }

      if (normalizedTarget === '/learn/civic-rights-escape-room') {
        return (
          normalizedPath === '/learn/civic-rights-escape-room' ||
          normalizedPath.startsWith('/learn/civic-rights-escape-room/')
        );
      }

      if (normalizedTarget === '/learn/impact-evaluation-lab') {
        return (
          normalizedPath === '/learn/impact-evaluation-lab' ||
          normalizedPath.startsWith('/learn/impact-evaluation-lab/')
        );
      }

      if (normalizedTarget === '/learn/discharge-continuity-simulator') {
        return (
          normalizedPath === '/learn/discharge-continuity-simulator' ||
          normalizedPath.startsWith('/learn/discharge-continuity-simulator/')
        );
      }

      if (normalizedTarget === '/learn/heat-equity-detective') {
        return (
          normalizedPath === '/learn/heat-equity-detective' ||
          normalizedPath.startsWith('/learn/heat-equity-detective/')
        );
      }

      if (normalizedTarget === '/learn/ward-boundary-simulator') {
        return (
          normalizedPath === '/learn/ward-boundary-simulator' ||
          normalizedPath.startsWith('/learn/ward-boundary-simulator/')
        );
      }

      if (normalizedTarget === '/learn/scheme-change-impact-simulator') {
        return (
          normalizedPath === '/learn/scheme-change-impact-simulator' ||
          normalizedPath.startsWith('/learn/scheme-change-impact-simulator/')
        );
      }

      if (normalizedTarget === '/learn/volunteer-dispatch') {
        return (
          normalizedPath === '/learn/volunteer-dispatch' ||
          normalizedPath.startsWith('/learn/volunteer-dispatch/')
        );
      }

      if (normalizedTarget === '/learn/bias-investigation') {
        return (
          normalizedPath === '/learn/bias-investigation' ||
          normalizedPath.startsWith('/learn/bias-investigation/')
        );
      }

      if (normalizedTarget === '/learn/notice-deadline-planner') {
        return (
          normalizedPath === '/learn/notice-deadline-planner' ||
          normalizedPath.startsWith('/learn/notice-deadline-planner/')
        );
      }

      if (normalizedTarget === '/learn/forensics-lab') {
        return (
          normalizedPath === '/learn/forensics-lab' ||
          normalizedPath.startsWith('/learn/forensics-lab/')
        );
      }

      if (normalizedTarget === '/learn/emergency-communication-relay') {
        return (
          normalizedPath === '/learn/emergency-communication-relay' ||
          normalizedPath.startsWith('/learn/emergency-communication-relay/')
        );
      }

      if (normalizedTarget === '/learn/community-budget-assembly') {
        return (
          normalizedPath === '/learn/community-budget-assembly' ||
          normalizedPath.startsWith('/learn/community-budget-assembly/')
        );
      }

      if (normalizedTarget === '/learn/neighbourhood-noise-evidence-lab') {
        return (
          normalizedPath === '/learn/neighbourhood-noise-evidence-lab' ||
          normalizedPath.startsWith('/learn/neighbourhood-noise-evidence-lab/')
        );
      }

      if (normalizedTarget === '/learn/transit-disruption-game') {
        return (
          normalizedPath === '/learn/transit-disruption-game' ||
          normalizedPath.startsWith('/learn/transit-disruption-game/')
        );
      }

      if (normalizedTarget === '/learn/supply-chain-resilience-game') {
        return (
          normalizedPath === '/learn/supply-chain-resilience-game' ||
          normalizedPath.startsWith('/learn/supply-chain-resilience-game/')
        );
      }

      if (normalizedTarget === '/learn/community-mediation-arena') {
        return (
          normalizedPath === '/learn/community-mediation-arena' ||
          normalizedPath.startsWith('/learn/community-mediation-arena/')
        );
      }

      if (normalizedTarget === '/outbreak-info-simulator') {
        return (
          normalizedPath === '/outbreak-info-simulator' ||
          normalizedPath === '/public-health-outbreak-simulator' ||
          normalizedPath === '/signal-vs-rumour'
        );
      }

      if (normalizedTarget === '/forest-commons-game') {
        return (
          normalizedPath === '/forest-commons-game' ||
          normalizedPath === '/forest-commons-stewardship' ||
          normalizedPath === '/forest-rights-map-game'
        );
      }

      if (normalizedTarget === '/transit-rescue-game') {
        return (
          normalizedPath === '/transit-rescue-game' ||
          normalizedPath === '/public-transit-rescue' ||
          normalizedPath === '/last-mile-journey-puzzle'
        );
      }

      if (normalizedTarget === '/civic-language-decoder') {
        return (
          normalizedPath === '/civic-language-decoder' ||
          normalizedPath === '/language-decoder' ||
          normalizedPath === '/notice-decoder'
        );
      }

      if (normalizedTarget === '/learn/pollution-evidence-quest') {
        return (
          normalizedPath === '/learn/pollution-evidence-quest' ||
          normalizedPath.startsWith('/learn/pollution-evidence-quest/')
        );
      }

      if (normalizedTarget === '/learn/kiosk-usability') {
        return (
          normalizedPath === '/learn/kiosk-usability' ||
          normalizedPath.startsWith('/learn/kiosk-usability/')
        );
      }

      if (normalizedTarget === '/learn/data-interoperability-quest') {
        return (
          normalizedPath === '/learn/data-interoperability-quest' ||
          normalizedPath.startsWith('/learn/data-interoperability-quest/')
        );
      }

      if (normalizedTarget === '/learn/civic-evidence-redaction-puzzle') {
        return (
          normalizedPath === '/learn/civic-evidence-redaction-puzzle' ||
          normalizedPath.startsWith('/learn/civic-evidence-redaction-puzzle/')
        );
      }

      return normalizedPath === normalizedTarget;
    },
    [normalizedPath, isServiceDetail, normalizePath]
  );

  // Close drawer whenever the route changes.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setIsOpen(false);
  }

  // Close drawer on Escape and lock background scrolling.
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Close the drawer when transitioning to a desktop viewport.
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1440) {
        setIsOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Keep focus inside the drawer while it is open.
  useEffect(() => {
    if (isOpen) {
      const firstFocusable = drawerRef.current?.querySelector(
        'a[href], button:not([disabled]), input:not([disabled])'
      );

      firstFocusable?.focus();
    }
  }, [isOpen]);

  // Safe logout handling.
  const handleLogout = async () => {
    if (isLoggingOut) return;

    try {
      setIsLoggingOut(true);

      await logout();

      setIsOpen(false);
      navigate('/login', { replace: true });
    } catch (error) {
      logDiagnostic('Logout failed', error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Navigation link component.
  const renderNavLink = ({
    to,
    label,
    icon: Icon,
    activeTarget,
    className = '',
    style = {},
    admin = false
  }) => {
    const active = isNavActive(activeTarget || to);

    return (
      <Link
        key={to}
        to={to}
        onClick={() => setIsOpen(false)}
        className={`nav-drawer-link ${className} ${
          active ? 'is-active' : ''
        }`}
        aria-current={active ? 'page' : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          fontSize: '1rem',
          fontWeight: active ? '700' : '600',
          color: admin
            ? 'var(--accent-main)'
            : 'var(--text-primary)',
          textDecoration: 'none',
          padding: '0.7rem 0.85rem',
          borderRadius: '0.65rem',
          transition: 'background 0.2s ease, color 0.2s ease',
          ...style
        }}
      >
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            minWidth: 0
          }}
        >
          {Icon && (
            <Icon
              size={19}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          )}

          <span>{label}</span>
        </span>

        {active ? (
          <span
            className="nav-drawer-indicator"
            aria-hidden="true"
          />
        ) : (
          <ChevronRight
            size={15}
            color="var(--text-tertiary)"
            aria-hidden="true"
          />
        )}
      </Link>
    );
  };

  return (
    <nav
      id="site-navigation"
      aria-label="Main Navigation"
      tabIndex="-1"
      className="nav-glass animate-fade-in"
    >
      {/* HEADER */}
      <div
        className="container flex-between nav-container"
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem'
        }}
      >
        {/* BRAND */}
        <Link
          to="/"
          className="nav-brand"
          aria-label="Civic Help Setu Home"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            fontWeight: '800',
            fontSize: 'clamp(1.1rem, 5vw, 1.5rem)',
            color: 'var(--text-primary)',
            minWidth: 0,
            textDecoration: 'none'
          }}
        >
          <div
            className="nav-brand__logo"
            style={{
              width: '2.5rem',
              height: '2.5rem',
              minWidth: '2.5rem',
              borderRadius: '0.75rem',
              background: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Shield
              size={20}
              color="var(--bg-main)"
              fill="currentColor"
              aria-hidden="true"
            />
          </div>

          <span
            className="nav-brand__text"
            style={{
              letterSpacing: '-0.02em',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {t('nav.brand', 'Civic Help Setu')}
          </span>
        </Link>

        {/* HEADER ACTIONS */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexShrink: 0
          }}
        >
          <div
            className="desktop-nav-items"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            {/* NETWORK STATUS */}
            <button
              type="button"
              onClick={() => setShowOfflineModal(true)}
              aria-label={
                isOnline
                  ? 'Online. View offline cache status'
                  : 'Offline mode active. View cache status'
              }
              title={
                isOnline
                  ? 'Network Online - View Offline Cache'
                  : 'Offline Mode Active'
              }
              style={{
                minHeight: '44px',
                minWidth: '44px',
                padding: '0.4rem 0.65rem',
                background: isOnline
                  ? 'var(--glass-bg)'
                  : 'rgba(239, 68, 68, 0.15)',
                border: `1px solid ${
                  isOnline
                    ? 'var(--border-main)'
                    : 'rgba(239, 68, 68, 0.35)'
                }`,
                borderRadius: '99px',
                color: isOnline
                  ? 'var(--text-secondary)'
                  : '#ef4444',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.75rem',
                fontWeight: '600'
              }}
            >
              {isOnline ? (
                <>
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: '#10b981'
                    }}
                  />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <WifiOff size={13} />
                  <span>Offline</span>
                </>
              )}
            </button>

            {/* EMERGENCY SOS */}
            <button
              type="button"
              onClick={() => setShowSosModal(true)}
              aria-label="Open emergency helplines"
              title="Rapid Emergency Helplines"
              style={{
                minHeight: '44px',
                minWidth: '44px',
                padding: '0.4rem 0.65rem',
                borderRadius: '999px',
                border: '1px solid #ef4444',
                background: 'rgba(239, 68, 68, 0.12)',
                color: '#ef4444',
                fontSize: '0.78rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <PhoneCall size={14} />
              <span>SOS</span>
            </button>

            {/* VOICE NAVIGATION */}
            <button
              type="button"
              onClick={() => setShowVoiceNavModal(true)}
              className="top-navbar-theme-btn"
              title="Multilingual Voice Navigation"
              aria-label="Open multilingual voice navigation"
              style={{
                minHeight: '44px',
                minWidth: '44px',
                padding: '0.45rem',
                background: 'rgba(14, 165, 233, 0.1)',
                borderRadius: '50%',
                color: '#0284c7',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Mic size={18} />
            </button>
          </div>

          {/* THEME TOGGLE */}
          <button
            type="button"
            onClick={toggleTheme}
            className="top-navbar-theme-btn"
            title={
              theme === 'dark'
                ? 'Switch to Light Mode'
                : 'Switch to Dark Mode'
            }
            aria-label={
              theme === 'dark'
                ? 'Switch to light theme'
                : 'Switch to dark theme'
            }
            style={{
              minHeight: '44px',
              minWidth: '44px',
              padding: '0.45rem',
              background: 'var(--glass-bg-hover)',
              borderRadius: '50%',
              color: 'var(--text-primary)',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {theme === 'dark' ? (
              <Sun size={18} />
            ) : (
              <Moon size={18} />
            )}
          </button>

          {/* MENU TOGGLE */}
          <button
            ref={menuButtonRef}
            type="button"
            className="hamburger-toggle-btn"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={
              isOpen
                ? 'Close navigation menu'
                : 'Open navigation menu'
            }
            aria-expanded={isOpen}
            aria-controls="mobile-navigation-drawer"
            style={{
              minHeight: '44px',
              minWidth: '44px',
              padding: '0.45rem',
              background: 'var(--glass-bg-hover)',
              borderRadius: '50%',
              color: 'var(--text-primary)',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {isOpen ? (
              <X size={24} />
            ) : (
              <Menu size={24} />
            )}
          </button>
        </div>
      </div>

      {/* NAVIGATION DRAWER */}
      {isOpen && (
        <>
          {/* BACKDROP */}
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => {
              setIsOpen(false);
              menuButtonRef.current?.focus();
            }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 998,
              background: 'rgba(0, 0, 0, 0.35)',
              border: 'none',
              cursor: 'default'
            }}
          />

          <div
            id="mobile-navigation-drawer"
            ref={drawerRef}
            className="mobile-drawer-dropdown"
            role="region"
            aria-label="Navigation menu"
            style={{
              position: 'absolute',
              top: '100%',
              right: 0,
              zIndex: 999,
              background: 'var(--bg-secondary)',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              borderTop: '1px solid var(--border-main)',
              borderRadius: '0 0 1rem 1rem',
              boxShadow: '0 15px 40px rgba(0,0,0,0.16)',
              maxHeight: 'calc(100dvh - 5rem)',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              width: 'min(100%, 450px)',
              maxWidth: '450px'
            }}
          >
            {/* USER PROFILE */}
            {user && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  paddingBottom: '1rem',
                  borderBottom: '1px solid var(--border-main)'
                }}
              >
                {user.imageUrl ? (
                  <img
                    src={user.imageUrl}
                    alt=""
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '50%',
                      objectFit: 'cover'
                    }}
                  />
                ) : (
                  <User
                    size={30}
                    color="var(--accent-main)"
                  />
                )}

                <div style={{ minWidth: 0 }}>
                  <p
                    style={{
                      fontWeight: '700',
                      color: 'var(--text-primary)',
                      margin: 0
                    }}
                  >
                    {user.username || 'Citizen'}
                  </p>

                  <p
                    style={{
                      fontSize: '0.8rem',
                      color: 'var(--text-tertiary)',
                      margin: '0.2rem 0 0',
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {user.email || user.role}
                  </p>
                </div>
              </div>
            )}

            <div
              className="mobile-only-tools"
              style={{
                flexDirection: 'column',
                gap: '0.6rem',
                width: '100%'
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '0.5rem',
                  alignItems: 'center'
                }}
              >
                <button
                  type="button"
                  onClick={() => { setShowSosModal(true); setIsOpen(false); }}
                  style={{
                    minHeight: '44px',
                    padding: '0.4rem 0.5rem',
                    borderRadius: '99px',
                    border: '1px solid #ef4444',
                    background: 'rgba(239, 68, 68, 0.12)',
                    color: '#ef4444',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <PhoneCall size={13} />
                  <span>SOS</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setShowOfflineModal(true); setIsOpen(false); }}
                  style={{
                    minHeight: '44px',
                    padding: '0.4rem 0.5rem',
                    borderRadius: '99px',
                    border: `1px solid ${isOnline ? 'var(--border-main)' : 'rgba(239, 68, 68, 0.35)'}`,
                    background: isOnline ? 'var(--glass-bg)' : 'rgba(239, 68, 68, 0.15)',
                    color: isOnline ? 'var(--text-secondary)' : '#ef4444',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem'
                  }}
                >
                  {isOnline ? (
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        background: '#10b981',
                        display: 'inline-block'
                      }}
                    />
                  ) : (
                    <WifiOff size={13} style={{ color: '#ef4444' }} />
                  )}
                  <span>{isOnline ? 'Online' : 'Offline'}</span>
                </button>
              </div>
            </div>

            {/* SEARCH AND LANGUAGE */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.85rem',
                width: '100%'
              }}
            >
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center'
                  }}
                >
                  <VoiceSearchInput
                    onTranscript={(transcript) => {
                      setIsOpen(false);
                      navigate(
                        `/services?q=${encodeURIComponent(transcript)}`
                      );
                    }}
                    onServiceMatched={(match) => {
                      if (match?.targetServiceId) {
                        setIsOpen(false);
                        navigate(
                          `/services/${match.targetServiceId}`
                        );
                      }
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: 'var(--glass-bg)',
                  padding: '0.25rem 0.3rem',
                  borderRadius: '99px',
                  border: '1px solid var(--border-main)'
                }}
              >
                <span
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)'
                  }}
                >
                  {t('nav.language', 'Language')}
                </span>

                <LanguageSwitcher variant="mobile" />
              </div>
            </div>

            {/* ACCESSIBILITY */}
            <div
              className="drawer-accessibility-panel"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
                width: '100%',
                paddingBottom: '0.85rem',
                borderBottom: '1px solid var(--border-main)'
              }}
            >
              <p
                style={{
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  color: 'var(--text-tertiary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  margin: 0
                }}
              >
                Accessibility
              </p>

              <div
                style={{
                  display: 'flex',
                  gap: '0.75rem',
                  alignItems: 'center',
                  flexWrap: 'wrap'
                }}
              >
                <PlainLanguageToggle />

                {isServiceDetail && (
                  <FocusModeNavToggle />
                )}
              </div>
            </div>

            {/* MAIN NAVIGATION */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem'
              }}
            >
              <p
                style={{
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  color: 'var(--text-tertiary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  margin: '0 0 0.4rem',
                  padding: '0 0.85rem'
                }}
              >
                Explore
              </p>

              {renderNavLink({
                to: '/services',
                label: t('nav.services', 'Services'),
                icon: BookOpen
              })}

              {renderNavLink({
                to: '/caregiver-benefits',
                activeTarget: '/caregiver-benefits',
                label: t('nav.caregiverBenefits', 'Caregiver Benefit Directory'),
                icon: HeartHandshake
              })}

              {renderNavLink({
                to: '/samarth-navigator',
                activeTarget: '/samarth-navigator',
                label: t('nav.samarthNavigator', 'Samarth Respite-Care Navigator'),
                icon: Home
              })}

              {renderNavLink({
                to: '/scholarship-reconciliation',
                activeTarget: '/scholarship-reconciliation',
                label: t('nav.scholarshipReconciliation', 'Scholarship Reconciliation'),
                icon: GraduationCap
              })}

              {renderNavLink({
                to: '/offline-emergency-card',
                activeTarget: '/offline-emergency-card',
                label: t('nav.offlineEmergencyCard', 'Offline Emergency Card'),
                icon: ShieldCheck
              })}

              {renderNavLink({
                to: '/acronyms',
                label: 'Acronyms',
                icon: FileText
              })}

              {renderNavLink({
                to: '/eligibility',
                label: 'Eligibility Checker',
                icon: Shield
              })}

              {renderNavLink({
                to: '/nearby',
                activeTarget: '/nearby',
                label: t('nav.nearby', 'Nearby Centers'),
                icon: MapPin
              })}

              {renderNavLink({
                to: '/crematorium-directory',
                label: 'Crematorium Directory',
                icon: Users
              })}

              {renderNavLink({
                to: '/cremation-booking-fee-audit',
                label: 'Cremation Fee & Receipt Audit',
                icon: ReceiptText
              })}

              {renderNavLink({
                to: '/water-tanker',
                label: 'Water Tanker Tracker',
                icon: Droplets
              })}

              {renderNavLink({
                to: '/up-heatwave-relief',
                label: t('nav.heatwaveRelief', 'UP Heatwave & Cooling Map'),
                icon: Sun
              })}

              {renderNavLink({
                to: '/heatwave-action-dashboard',
                label: t('nav.heatwaveActionDashboard', 'Heatwave Action Dashboard'),
                icon: Sun
              })}

              {renderNavLink({
                to: '/learn/heat-equity-detective',
                activeTarget: '/learn/heat-equity-detective',
                label: t('nav.heatEquityDetective', 'Heat Equity Detective'),
                icon: Trees
              })}

              {renderNavLink({
                to: '/water-quality',
                label: 'Water Quality Register',
                icon: Droplets
              })}

              {renderNavLink({
                to: '/water-standpost-repair',
                label: 'Water Standpost Repair',
                icon: Droplets
              })}

              {renderNavLink({
                to: '/water-commons-simulator',
                label: t('nav.waterCommonsSimulator', 'Local Water Commons Simulation'),
                icon: Droplets
              })}

              {renderNavLink({
                to: '/pds-shops',
                label: 'Fair Price Shops (PDS)',
                icon: Store
              })}

              {renderNavLink({
                to: '/community-facilities',
                label: 'Community Facilities',
                icon: Home
              })}

              {renderNavLink({
                to: '/neighbourhood-resource-exchange',
                label: t('nav.neighbourhoodResource', 'Neighbourhood Resource Exchange'),
                icon: Gift,
              })}

              {renderNavLink({
                to: '/public-toilets',
                label: 'Public Toilets',
                icon: MapPin,
              })}

              {renderNavLink({
                to: '/library-directory',
                label: 'Public Libraries',
                icon: BookOpen
              })}

              {renderNavLink({
                to: '/early-intervention-directory',
                activeTarget: '/early-intervention-directory',
                label: t('nav.earlyInterventionDirectory', 'Early Intervention & Support'),
                icon: HeartPulse
              })}

              {renderNavLink({
                to: '/product-recalls',
                activeTarget: '/product-recalls',
                label: t('nav.productRecalls', 'Product Recalls & Alerts'),
                icon: ShieldAlert
              })}

              {renderNavLink({
                to: '/inclusive-education-locator',
                label: 'Inclusive Education Locator',
                icon: GraduationCap,
              })}

              {renderNavLink({
                to: '/unclaimed-property-guide',
                label: 'Unclaimed Property Guide',
                icon: Landmark,
              })}

              {renderNavLink({
                to: '/fare-revision-explainer',
                label: t('nav.fareRevisionExplainer', 'Transit Fare Revision Explainer'),
                icon: MapPin,
              })}

              {renderNavLink({
                to: '/school-transfer-guide',
                label: 'School Transfer & Equivalence',
                icon: GraduationCap,
              })}

              {renderNavLink({
                to: '/exam-accommodation-planner',
                label: 'Exam Accommodation Planner',
                icon: FileText,
              })}

              {renderNavLink({
                to: '/women-disability-support',
                label: t('nav.womenDisabilitySupport', 'Women & Disability Support'),
                icon: HeartHandshake,
              })}

              {renderNavLink({
                to: '/niramaya-guide',
                label: t('nav.niramayaGuide', 'Niramaya Health Insurance'),
                icon: HeartPulse,
              })}

              {renderNavLink({
                to: '/public-health-insurance-guide',
                activeTarget: '/public-health-insurance-guide',
                label: t('nav.publicHealthEntitlementGuide', 'Disability Public Health Coverage'),
                icon: HeartPulse,
              })}

              {renderNavLink({
                to: '/disability-tax-deduction',
                activeTarget: '/disability-tax-deduction',
                label: t('nav.disabilityTaxDeduction', 'Disability Tax Deductions'),
                icon: ReceiptText,
              })}

              {renderNavLink({
                to: '/pwd-disaster-support',
                activeTarget: '/pwd-disaster-support',
                label: t('nav.pwdDisasterSupport', 'PwD Disaster & Device Support'),
                icon: ShieldAlert,
              })}

              {renderNavLink({
                to: '/tenders',
                label: t('nav.tenders', 'Tender Readiness'),
                icon: FileText
              })}

              {renderNavLink({
                to: '/public-works-tracker',
                label: t('nav.publicWorksTracker', 'Public Works Milestones'),
                icon: ClipboardList
              })}

              {renderNavLink({
                to: '/trade-licence-noc-planner',
                label: t('nav.tradeLicenceNocPlanner', 'Trade Licence & NOC Planner'),
                icon: Store
              })}

              {renderNavLink({
                to: '/fee-evidence',
                activeTarget: '/fee-evidence',
                label: 'Fee Evidence Assistant',
                icon: ReceiptText
              })}

              {renderNavLink({
                to: '/rental-checklist',
                label: t('nav.rentalChecklist', 'Rental Checklist'),
                icon: KeyRound
              })}

              {renderNavLink({
                to: '/address-change-planner',
                label: t('nav.addressChange', 'Address Change Planner'),
                icon: Navigation
              })}

              {renderNavLink({
                to: '/safe-migration-game',
                label: t('nav.safeMigrationGame', 'Safe Migration Planning Game'),
                icon: Compass
              })}

              {renderNavLink({
                to: '/form-field-explainer',
                label: t('nav.formExplainer', 'Form Field Explainer'),
                icon: HelpCircle
              })}

              {renderNavLink({
                to: '/citizen-drafts',
                label: 'Citizen Drafts & Sync',
                icon: FileText
              })}

              {renderNavLink({
                to: '/provenance',
                label: 'Data Lineage',
                icon: GitFork
              })}

              {renderNavLink({
                to: '/learn/civic-rights-escape-room',
                activeTarget: '/learn/civic-rights-escape-room',
                label: t('nav.civicRightsEscapeRoom', 'Civic Rights Escape Room'),
                icon: KeyRound
              })}

              {renderNavLink({
                to: '/cyber-safety-escape-room',
                label: t('nav.cyberSafetyEscapeRoom', 'Cyber-Safety Escape Room'),
                icon: ShieldAlert
              })}

              {renderNavLink({
                to: '/learn/impact-evaluation-lab',
                activeTarget: '/learn/impact-evaluation-lab',
                label: t('nav.impactEvaluationLab', 'Impact Evaluation Lab'),
                icon: Scale
              })}

              {renderNavLink({
                to: '/learn/forensics-lab',
                activeTarget: '/learn/forensics-lab',
                label: t('nav.forensicsLab', 'Civic Data Forensics Lab'),
                icon: Scale
              })}

              {renderNavLink({
                to: '/learn/civic-evidence-redaction-puzzle',
                activeTarget: '/learn/civic-evidence-redaction-puzzle',
                label: t('nav.evidenceRedactionPuzzle', 'Evidence Redaction Puzzle'),
                icon: EyeOff
              })}

              {renderNavLink({
                to: '/counter-demand',
                label: t('nav.counterDemand', 'Counter Demand & Staffing'),
                icon: BarChart2
              })}

              {renderNavLink({
                to: '/learn/bias-investigation',
                activeTarget: '/learn/bias-investigation',
                label: t('nav.biasInvestigation', 'Data Bias Investigation'),
                icon: Database
              })}

              {renderNavLink({
                to: '/surveys',
                label: 'Civic Surveys',
                icon: FileText
              })}

              {renderNavLink({
                to: '/learn/translation-quality-tournament',
                activeTarget: '/learn/translation-quality-tournament',
                label: t('nav.translationTournament', 'Translation Tournament'),
                icon: Languages
              })}

              {renderNavLink({
                to: '/learn/public-asset-mystery',
                activeTarget: '/learn/public-asset-mystery',
                label: t('nav.publicAssetMystery', 'Public Asset Mystery'),
                icon: Landmark
              })}

              {renderNavLink({
                to: '/learn/pollution-evidence-quest',
                activeTarget: '/learn/pollution-evidence-quest',
                label: t('nav.pollutionEvidenceQuest', 'Pollution Evidence Quest'),
                icon: Leaf
              })}

              {renderNavLink({
                to: '/learn/data-interoperability-quest',
                activeTarget: '/learn/data-interoperability-quest',
                label: t('nav.dataInteroperabilityQuest', 'Data Interoperability Quest'),
                icon: GitCompare
              })}

              {renderNavLink({
                to: '/learn/kiosk-usability',
                activeTarget: '/learn/kiosk-usability',
                label: t('nav.kioskUsability', 'Kiosk Usability Lab'),
                icon: MonitorCheck
              })}

              {renderNavLink({
                to: '/evidence-bundles',
                label: 'Evidence Bundles',
                icon: FolderLock
              })}

              {renderNavLink({
                to: '/data-clean-room',
                label: 'Data Clean Room',
                icon: Shield
              })}

              {renderNavLink({
                to: '/up-jan-sunwai',
                label: t('nav.upJanSunwai', 'UP Jan Sunwai & Hearings'),
                icon: Calendar
              })}

              {renderNavLink({
                to: '/environmental-consultation-builder',
                label: t('nav.environmentalConsultationBuilder', 'EIA Consultation Builder'),
                icon: Leaf
              })}

              {renderNavLink({
                to: '/continuity-planner',
                activeTarget: '/continuity-planner',
                label: t('nav.continuityPlanner', 'Continuity & Drills'),
                icon: ShieldAlert
              })}

              {renderNavLink({
                to: '/senior-citizen-tribunal',
                label: 'Senior Citizen Tribunal',
                icon: Scale
              })}

              {renderNavLink({
                to: '/rera-dispute-workspace',
                label: 'RERA Homebuyer Rights',
                icon: Building2
              })}

              {renderNavLink({
                to: '/stray-animal-workspace',
                label: 'Stray Animal & Rabies PEP',
                icon: HeartHandshake
              })}

              {renderNavLink({
                to: '/animal-carcass-removal',
                label: 'Carcass Removal & Receipt',
                icon: ShieldAlert
              })}

              {renderNavLink({
                to: '/noise-pollution-workspace',
                label: 'Noise Pollution & Curfew',
                icon: Volume2
              })}

              {renderNavLink({
                to: '/solid-waste-workspace',
                label: 'Solid Waste & NGT',
                icon: Recycle
              })}

              {renderNavLink({
                to: '/route-planning',
                label: 'Route Planning & Audit',
                icon: Route
              })}

              {renderNavLink({
                to: '/bus-contract-performance',
                label: t('nav.busContractPortal', 'Bus Contract & Missed Trips'),
                icon: Route
              })}

              {renderNavLink({
                to: '/clinical-establishment-workspace',
                label: 'Clinical Establishment & Patient Rights',
                icon: HeartPulse
              })}

              {renderNavLink({
                to: '/learn/discharge-continuity-simulator',
                activeTarget: '/learn/discharge-continuity-simulator',
                label: t('nav.dischargeContinuitySimulator', 'Discharge Continuity Simulator'),
                icon: HeartPulse
              })}

              {renderNavLink({
                to: '/outbreak-info-simulator',
                label: t('nav.outbreakSimulator', 'Outbreak Info Simulator'),
                icon: Radio
              })}

              {renderNavLink({
                to: '/electricity-consumer-workspace',
                label: 'Electricity & Consumer Rights',
                icon: Zap
              })}
              {renderNavLink({
                to: '/community-energy-simulator',
                label: t('nav.energySimulator', 'Community Energy Simulator'),
                icon: Sun
              })}
              {renderNavLink({
                to: '/forest-commons-game',
                label: t('nav.forestCommonsGame', 'Forest Commons Game'),
                icon: Trees
              })}
              {renderNavLink({
                to: '/transit-rescue-game',
                label: t('nav.transitRescueGame', 'Transit Network Rescue'),
                icon: Route
              })}
              {renderNavLink({
                to: '/civic-language-decoder',
                label: t('nav.civicLanguageDecoder', 'Civic Language Decoder'),
                icon: Languages
              })}
              {renderNavLink({ to: '/accessibility-audit-workspace', label: 'Universal Accessibility Audit', icon: Scale })}
              {renderNavLink({ to: '/accessibility-tracker', label: 'Accessibility Complaint Tracker', icon: Scale })}
              {renderNavLink({
                to: '/disability-grievance-navigator',
                label: t('nav.disabilityGrievanceNavigator', 'Disability Grievance & Commissioner Navigator'),
                icon: Scale
              })}
              {renderNavLink({
                to: '/accessibility-caption-quest',
                label: t('nav.captionQuest', 'Accessibility Caption Quest'),
                icon: Captions
              })}
              {renderNavLink({
                to: '/accessibility-route-builder',
                label: t('nav.accessibilityRouteBuilder', 'Accessibility Route Builder'),
                icon: Route
              })}
              {renderNavLink({
                to: '/disability-benefit-simulator',
                activeTarget: '/disability-benefit-simulator',
                label: t('nav.disabilitySimulator', 'Disability Benefit Simulator'),
                icon: HeartHandshake
              })}
              {renderNavLink({ to: '/dark-patterns-workspace', label: 'Dark Patterns & Consumer Redressal', icon: Scale })}
              {renderNavLink({
                to: '/street-vendor-workspace',
                label: 'Street Vendor Rights & TVC',
                icon: Store
              })}

              {renderNavLink({
                to: '/rte-quota-workspace',
                label: 'RTE Quota & Child Rights',
                icon: GraduationCap
              })}

              {renderNavLink({
                to: '/evidence-dossier',
                label: 'Evidence Dossier & Integrity',
                icon: FolderLock
              })}
              {renderNavLink({
                to: '/legal-sources',
                label: 'Legal Source Review',
                icon: Scale
              })}
              {renderNavLink({
                to: '/public-data-viz-challenge',
                label: t('nav.dataVizChallenge', 'Data Visualisation Challenge'),
                icon: BarChart2
              })}
              {renderNavLink({
                to: '/rti-request-design-studio',
                label: t('nav.rtiDesignStudio', 'RTI Request Design Studio'),
                icon: FileSearch
              })}
              {renderNavLink({
                to: '/tenants',
                label: 'Authority Workspaces',
                icon: Building2
              })}

              {renderNavLink({
                to: '/synthetic-datasets',
                label: 'Synthetic Dataset Generator',
                icon: Database
              })}

              {renderNavLink({
                to: '/civic-data-api',
                label: 'Civic Data API',
                icon: KeyRound
              })}

              {renderNavLink({
                to: '/track',
                label: t('nav.track', 'Track Status'),
                icon: Settings
              })}

              {renderNavLink({
                to: '/civic-works',
                label: t('nav.civicWorks', 'Ward Public Works'),
                icon: Users
              })}

              {renderNavLink({
                to: '/micro-volunteer-board',
                activeTarget: '/micro-volunteer',
                label: t('nav.microVolunteer', 'Micro-Volunteer Board'),
                icon: ClipboardList
              })}

              {renderNavLink({
                to: '/public-projects',
                activeTarget: '/public-projects',
                label: 'Public Project Timeline',
                icon: Building2
              })}

              {renderNavLink({
                to: '/site-diary-investigator',
                label: t('nav.siteDiaryInvestigator', 'Site Diary Investigator'),
                icon: ClipboardList
              })}

              {renderNavLink({
                to: '/volunteer',
                label: t('nav.volunteer', 'Volunteer Coordination'),
                icon: KeyRound
              })}

              {renderNavLink({
                to: '/ward-budget',
                label: t('nav.wardBudget', 'Ward Budget & Deliberation'),
                icon: Users
              })}

              {renderNavLink({
                to: '/public-hearing-roleplay-studio',
                label: t('nav.publicHearingRoleplayStudio', 'Public Hearing Roleplay Studio'),
                icon: Scale
              })}

              {renderNavLink({
                to: '/federated-data',
                activeTarget: '/federated-data',
                label: t('nav.federatedData', 'Federated Civic Data'),
                icon: Database
              })}

              {renderNavLink({
                to: '/open-contracting',
                label: t('nav.openContracting', 'Procurement Red Flags'),
                icon: ShieldAlert
              })}

              {renderNavLink({
                to: '/municipal-contract-monitor',
                label: t('nav.municipalContractMonitor', 'Municipal Contract Monitor'),
                icon: FileText
              })}

              {renderNavLink({
                to: '/road-safety',
                label: t('nav.roadSafety', 'Road Safety Blackspots'),
                icon: AlertTriangle
              })}

              {renderNavLink({
                to: '/flood-board',
                label: t('nav.floodBoard', 'UP Flood & Drain Response'),
                icon: Droplets
              })}

              {renderNavLink({
                to: '/school-zone-safety',
                label: t('nav.schoolZoneSafety', 'School Zone Safety'),
                icon: School
              })}

              {renderNavLink({
                to: '/pedestrian-barrier-map',
                label: t('nav.pedestrianBarriers', 'Pedestrian Barrier Map'),
                icon: Navigation
              })}

              {renderNavLink({
                to: '/tree-health',
                activeTarget: '/tree-health',
                label: t('nav.treeHealth', 'Tree Health Inventory'),
                icon: Trees
              })}

              {renderNavLink({
                to: '/streetlights',
                activeTarget: '/streetlights',
                label: t('nav.streetlights', 'Streetlight Outages'),
                icon: Lightbulb
              })}

              {renderNavLink({
                to: '/relief-operations',
                activeTarget: '/relief-operations',
                label: t('nav.reliefOperations', 'Disaster Relief Operations'),
                icon: HeartHandshake
              })}

              {renderNavLink({
                to: '/ghg-inventory',
                activeTarget: '/ghg-inventory',
                label: t('nav.ghgInventory', 'GHG Inventory'),
                icon: Leaf
              })}

              {renderNavLink({
                to: '/assistant',
                label: t('nav.assistant', 'AI Assistant'),
                icon: Bot
              })}

              {renderNavLink({
                to: '/translation-workspace',
                label: t('nav.translationWorkspace', 'Translation Workspace'),
                icon: KeyRound
              })}

              {renderNavLink({
                to: '/international-support',
                activeTarget: '/international-support',
                label: 'International Support Navigator',
                icon: Globe2
              })}
            </div>

            {/* PERSONAL ACCOUNT */}
            {user && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                  paddingTop: '0.85rem',
                  borderTop: '1px solid var(--border-main)'
                }}
              >
                <p
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    color: 'var(--text-tertiary)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    margin: '0 0 0.4rem',
                    padding: '0 0.85rem'
                  }}
                >
                  My Account
                </p>

                {renderNavLink({
                  to: '/vault',
                  label: t('nav.vault', 'Document Vault'),
                  icon: Shield
                })}

                {renderNavLink({
                  to: '/saved',
                  label: t('nav.saved', 'Saved Guides'),
                  icon: Bookmark
                })}

                {renderNavLink({
                  to: '/change-feed',
                  label: t('nav.changeFeed', 'Change Feed'),
                  icon: ShieldAlert
                })}

                {renderNavLink({
                  to: '/citizen-drafts',
                  label: 'Drafts & Offline Sync',
                  icon: FileText
                })}

                {renderNavLink({
                  to: '/tenants',
                  label: 'Authority Workspaces',
                  icon: Building2
                })}

                {renderNavLink({
                  to: '/profile',
                  label: t('nav.profile', 'My Profile'),
                  icon: UserCircle
                })}

                {user && can('users.read', user) && (
                  renderNavLink({
                    to: '/admin',
                    label: t('nav.admin', 'Admin Portal'),
                    icon: Settings,
                    admin: true,
                    className: 'nav-drawer-link--admin'
                  })
                )}
              </div>
            )}

            {/* AUTHENTICATION */}
            {!user ? (
              <Link
                to="/login"
                onClick={() => setIsOpen(false)}
                className="btn btn-primary nav-drawer-link"
                aria-current={
                  isNavActive('/login') ? 'page' : undefined
                }
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  padding: '0.8rem 1rem',
                  fontSize: '0.95rem',
                  fontWeight: '700',
                  borderRadius: '0.65rem',
                  textDecoration: 'none',
                  width: '100%',
                  background: 'var(--text-primary)',
                  color: 'var(--bg-main)'
                }}
              >
                <User size={18} />
                {t('nav.signIn', 'Sign In')}
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                style={{
                  fontSize: '0.95rem',
                  fontWeight: '700',
                  color: 'var(--error)',
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  borderRadius: '0.65rem',
                  padding: '0.8rem 1rem',
                  cursor: isLoggingOut ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  width: '100%',
                  opacity: isLoggingOut ? 0.6 : 1
                }}
              >
                <LogOut size={18} />
                {isLoggingOut
                  ? 'Signing Out...'
                  : t('nav.signOut', 'Sign Out')}
              </button>
            )}

            {/* FOOTER */}
            <div
              style={{
                textAlign: 'center',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--border-main)'
              }}
            >
              <p
                style={{
                  fontSize: '0.72rem',
                  color: 'var(--text-tertiary)',
                  margin: 0
                }}
              >
                {t(
                  'nav.footer',
                  'Civic Help Setu • Your Digital Civic Companion'
                )}
              </p>
            </div>
          </div>
        </>
      )}

      {/* MODALS */}
      {showOfflineModal && (
        <OfflineCacheStatusModal
          isOpen={showOfflineModal}
          onClose={() => setShowOfflineModal(false)}
        />
      )}

      {showSosModal && (
        <EmergencyHelplineModal
          isOpen={showSosModal}
          onClose={() => setShowSosModal(false)}
        />
      )}

      {showVoiceNavModal && (
        <MultilingualVoiceNavigationModal
          isOpen={showVoiceNavModal}
          onClose={() => setShowVoiceNavModal(false)}
        />
      )}
    </nav>
  );
};

export default Navbar;