import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/utils/utils';

/** A panel from the right on a computer (`center` puts it in the middle, `wide` makes that wider), and from the bottom on a phone. */
export default function SidePanel({ open, onClose, title, center, wide, children }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const change = (next) => !next && onClose();

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={change}>
        <DialogContent
          aria-describedby={undefined}
          className={cn(
            'flex flex-col overflow-hidden',
            center
              ? ['max-h-[95dvh]', wide ? 'max-w-[560px]' : 'max-w-[440px]']
              : // `!` because the dialog's own slide from the top-left otherwise wins, and the panel flies in at a slant
                'left-auto right-0 top-0 h-[100dvh] max-w-[420px] translate-x-0 translate-y-0 rounded-none rounded-l-[28px] data-[state=closed]:slide-out-to-right-1/2 data-[state=closed]:!slide-out-to-top-0 data-[state=open]:slide-in-from-right-1/2 data-[state=open]:!slide-in-from-top-0',
          )}
        >
          <DialogHeader>
            <DialogTitle className="font-headline text-xl text-text">{title}</DialogTitle>
          </DialogHeader>
          {/* Only this scrolls, so the title and the close button stay put */}
          <div className="-mx-6 -mb-6 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-6">{children}</div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={change}>
      <DrawerContent aria-describedby={undefined} className="max-h-[86dvh] !rounded-t-[28px] !border-border !bg-bg2 text-text">
        <DrawerHeader className="text-left">
          <DrawerTitle className="font-headline text-xl text-text">{title}</DrawerTitle>
        </DrawerHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-6">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}
