import type { Col } from "@/components/DataTable";

type CancelCol = {
  action: (id: number) => Promise<unknown>;
  confirm: string;
  showKey?: string;
};

/** Edit + optional cancel/delete columns for list tables */
export function crudCols(
  t: (k: string) => string,
  editHref: string,
  cancel?: CancelCol,
  deleteCol?: CancelCol,
): Col[] {
  const cols: Col[] = [
    { key: "_edit", label: t("common.edit"), type: "editLink", href: editHref, hide: false },
  ];
  if (cancel) {
    cols.push({
      key: "_cancel",
      label: t("common.cancelDoc"),
      type: "action",
      action: cancel.action,
      confirm: cancel.confirm,
      showKey: cancel.showKey ?? "can_cancel",
    });
  }
  if (deleteCol) {
    cols.push({
      key: "_delete",
      label: t("common.delete"),
      type: "action",
      action: deleteCol.action,
      confirm: deleteCol.confirm,
      showKey: deleteCol.showKey,
    });
  }
  return cols;
}