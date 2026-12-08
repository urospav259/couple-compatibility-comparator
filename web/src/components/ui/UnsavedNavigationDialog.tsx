import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import type { useUnsavedChanges } from "../../hooks/useUnsavedChanges";

export function UnsavedNavigationDialog({
  blocker,
}: {
  blocker: ReturnType<typeof useUnsavedChanges>;
}) {
  return (
    <Dialog
      open={blocker.state === "blocked"}
      aria-labelledby="unsaved-navigation-title"
    >
      <DialogTitle id="unsaved-navigation-title">
        Leave without saving?
      </DialogTitle>
      <DialogContent>Your changes have not been saved.</DialogContent>
      <DialogActions>
        <Button onClick={() => blocker.state === "blocked" && blocker.reset()}>
          Keep editing
        </Button>
        <Button
          onClick={() => blocker.state === "blocked" && blocker.proceed()}
        >
          Discard and leave
        </Button>
      </DialogActions>
    </Dialog>
  );
}
