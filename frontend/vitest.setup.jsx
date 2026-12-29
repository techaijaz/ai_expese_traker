import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';
import { vi } from 'vitest';

// A full run loads the machine, so waiting for the screen to settle gets 5 seconds instead of 1
configure({ asyncUtilTimeout: 5000 });

// Mock lucide-react icons
vi.mock('lucide-react', () => {
  return new Proxy({}, {
    has: () => true,
    get: (target, prop) => {
      if (prop === '__esModule') return true;
      if (prop === 'then') return undefined; // or the module looks like a promise and the import never settles
      return (props) => <div data-testid={`icon-${String(prop).toLowerCase()}`} {...props} />;
    }
  });
});

// Mock Shadcn UI components
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className, ...props }) => <div className={className} {...props}>{children}</div>,
  CardHeader: ({ children, className, ...props }) => <div className={className} {...props}>{children}</div>,
  CardTitle: ({ children, className, ...props }) => <h3 className={className} {...props}>{children}</h3>,
  CardContent: ({ children, className, ...props }) => <div className={className} {...props}>{children}</div>,
  CardDescription: ({ children, className, ...props }) => <div className={className} {...props}>{children}</div>,
  CardFooter: ({ children, className, ...props }) => <div className={className} {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, className, ...props }) => <span className={className} {...props}>{children}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }) => open ? <div>{children}</div> : null,
  DialogContent: ({ children }) => <div>{children}</div>,
  DialogHeader: ({ children }) => <div>{children}</div>,
  DialogTitle: ({ children }) => <h2>{children}</h2>,
  DialogDescription: ({ children }) => <p>{children}</p>,
  DialogFooter: ({ children }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ children, open }) => open ? <div>{children}</div> : null,
  DrawerContent: ({ children }) => <div>{children}</div>,
  DrawerHeader: ({ children }) => <div>{children}</div>,
  DrawerTitle: ({ children }) => <h2>{children}</h2>,
  DrawerDescription: ({ children }) => <p>{children}</p>,
  DrawerFooter: ({ children }) => <div>{children}</div>,
  DrawerClose: ({ children }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, defaultValue }) => {
    return (
      <select 
        defaultValue={defaultValue} 
        onChange={(e) => onValueChange(e.target.value)}
        data-testid="mock-select"
      >
        {children}
      </select>
    );
  },
  SelectTrigger: ({ children }) => <div>{children}</div>,
  SelectValue: ({ placeholder }) => <span>{placeholder}</span>,
  SelectContent: ({ children }) => <>{children}</>,
  SelectItem: ({ children, value }) => <option value={value}>{children}</option>,
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }) => <div>{children}</div>,
  PopoverTrigger: ({ children }) => <div>{children}</div>,
  PopoverContent: ({ children }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: () => <div data-testid="mock-calendar" />,
}));

// Mock hooks
vi.mock('@/hooks/useFormat', () => ({
  default: () => ({
    formatAmount: (val) => `$${val}`,
    formatDate: (val) => String(val).slice(0, 10),
    currency: 'USD',
    currencySymbol: '$',
    preferences: {},
    decimalPlaces: 2,
    dateFormat: 'DD/MM/YYYY',
  }),
}));

vi.mock('@/hooks/use-media-query', () => ({
  useMediaQuery: () => true, // Default to desktop
}));

// jsdom lacks this, and the Radix checkbox measures itself with it
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
