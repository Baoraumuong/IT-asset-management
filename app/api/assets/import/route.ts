import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { isStaff, logHistory, requireUser, responseError } from "@/lib/api/auth";

type ImportRow = {
  asset_name: string;
  category: string;
  expiration_date: string | null;
  purchase_cost: number | null;
  serial: string | null;
  status: "ready to deploy";
  total_count: number;
};

type ImportParseResult = {
  items: ImportRow[];
  skipped: string[];
};

const headerAliases = {
  assetName: ["asset name", "asset_name", "item name", "item", "name", "resource name"],
  category: ["category", "type"],
  expirationDate: ["expiration date", "expiration_date", "expiry date", "expiry", "expires"],
  purchaseCost: ["purchase cost", "purchase_cost", "cost", "price"],
  totalCost: ["total cost", "total_cost", "batch cost", "batch_cost"],
  serial: ["serial", "serial number", "serial_number", "s/n"],
  totalCount: ["total count", "total_count", "quantity", "qty", "count"],
} as const;

export async function POST(req: Request) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (!isStaff(role)) {
    return responseError("Only managers can import inventory items.", 403);
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return responseError("Upload an Excel file named file.", 400);
  }

  const fileName = file.name.toLowerCase();
  if (!fileName.endsWith(".xlsx") && !fileName.endsWith(".xls")) {
    return responseError("Only .xlsx and .xls files are supported.", 400);
  }

  const rows = readWorkbookRows(await file.arrayBuffer());
  if (!rows.length) {
    return responseError("The spreadsheet does not contain any inventory rows.", 400);
  }

  const parsed = rows.reduce<ImportParseResult>(
    (result, row, index) => {
      const assetName = getString(row, headerAliases.assetName);

      if (!assetName) {
        result.skipped.push(`Row ${index + 2}: item name is required.`);
        return result;
      }

      const totalCount = getQuantity(row, headerAliases.totalCount);
      if (totalCount == null || totalCount < 1) {
        result.skipped.push(`Row ${index + 2}: quantity must be a whole number greater than 0.`);
        return result;
      }

      const purchaseCost =
        getNumber(row, headerAliases.purchaseCost) ??
        divideCurrency(getNumber(row, headerAliases.totalCost), totalCount);

      const item: ImportRow = {
        asset_name: assetName,
        category: getString(row, headerAliases.category) || "Other",
        expiration_date: getDate(row, headerAliases.expirationDate),
        purchase_cost: purchaseCost,
        serial: getString(row, headerAliases.serial) || null,
        status: "ready to deploy",
        total_count: 1,
      };

      result.items.push(...Array.from({ length: totalCount }, () => ({ ...item })));

      return result;
    },
    { items: [] as ImportRow[], skipped: [] as string[] }
  );

  if (!parsed.items.length) {
    return responseError(parsed.skipped[0] || "No valid inventory rows were found.", 400);
  }

  const { data: assets, error } = await supabase
    .from("assets")
    .insert(parsed.items)
    .select("asset_id, asset_name");

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "import_assets",
    actorId: user!.id,
    note: `Imported ${parsed.items.length} inventory item${parsed.items.length === 1 ? "" : "s"} from ${file.name}.`,
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(
    {
      imported: assets?.length || parsed.items.length,
      skipped: parsed.skipped,
    },
    { status: 201 }
  );
}

function readWorkbookRows(buffer: ArrayBuffer) {
  const workbook = XLSX.read(buffer, { cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];

  return XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
    defval: "",
    raw: true,
  });
}

function getString(row: Record<string, unknown>, aliases: readonly string[]) {
  const value = getCell(row, aliases);
  return value == null ? "" : String(value).trim();
}

function getNumber(row: Record<string, unknown>, aliases: readonly string[]) {
  const value = getCell(row, aliases);
  if (value == null || String(value).trim() === "") return null;

  const normalized = String(value).replace(/[,\s]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function getQuantity(row: Record<string, unknown>, aliases: readonly string[]) {
  const value = getCell(row, aliases);
  if (value == null || String(value).trim() === "") return 1;

  const normalized = String(value).replace(/[,\s]/g, "");
  const parsed = Number(normalized);
  return Number.isInteger(parsed) ? parsed : null;
}

function getDate(row: Record<string, unknown>, aliases: readonly string[]) {
  const value = getCell(row, aliases);
  if (value == null || String(value).trim() === "") return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return null;

  return parsed.toISOString().slice(0, 10);
}

function divideCurrency(value: number | null, divisor: number) {
  if (value == null) return null;
  return value / divisor;
}

function getCell(row: Record<string, unknown>, aliases: readonly string[]) {
  const lookup = new Map(
    Object.entries(row).map(([key, value]) => [normalizeHeader(key), value])
  );

  for (const alias of aliases) {
    const value = lookup.get(normalizeHeader(alias));
    if (value != null && String(value).trim() !== "") return value;
  }

  return null;
}

function normalizeHeader(header: string) {
  return header.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}
