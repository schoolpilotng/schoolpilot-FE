// DemoRequestsAdminPage.tsx
import React, { useCallback, useEffect, useState } from "react";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TablePagination,
    TableRow,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import DownloadIcon from "@mui/icons-material/Download";
import InfoIcon from "@mui/icons-material/Info";
import {
    fetchDemoRequests,
    updateDemoRequestStatus,
    type DemoRequestRow,
    type DemoRequestStatus,
} from "../../api/demoRequestService";

// ── Status options for the filter + per-row dropdown ──────────────────────
const STATUS_OPTIONS: { value: DemoRequestStatus; label: string }[] = [
    { value: 0, label: "New" },
    { value: 1, label: "Contacted" },
    { value: 2, label: "Demo booked" },
    { value: 3, label: "Converted" },
    { value: 4, label: "Declined" },
    { value: 5, label: "Spam" },
];

function asDemoStatus(raw: unknown): DemoRequestStatus | "" {
    if (raw === "" || raw === null || raw === undefined) return "";
    const n = Number(raw);
    if (Number.isNaN(n)) return "";
    if (n >= 0 && n <= 5) return n as DemoRequestStatus;
    return "";
}

function toDemoStatus(raw: unknown): DemoRequestStatus {
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 && n <= 5 ? (n as DemoRequestStatus) : 0;
}

function formatDate(iso: string | null | undefined): string {
    if (!iso) return "—";
    try {
        return new Date(iso).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return iso;
    }
}

export default function DemoRequestsAdminPage() {
    const theme = useTheme();

    const [items, setItems] = useState<DemoRequestRow[]>([]);
    const [totalCount, setTotalCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    const [statusFilter, setStatusFilter] = useState<DemoRequestStatus | "">("");
    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(25);

    // No account guard — this is a super-admin page and the endpoint is
    // global. The access token (read by createApiClient from localStorage)
    // is the only auth the request needs.
    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetchDemoRequests({
                page,
                pageLength: rowsPerPage,
                status: statusFilter === "" ? undefined : statusFilter,
            });
            setItems(res.items);
            setTotalCount(res.itemCount);
        } catch (err: any) {
            setError(err?.message || "Failed to load demo requests");
            setItems([]);
            setTotalCount(0);
        } finally {
            setLoading(false);
        }
    }, [page, rowsPerPage, statusFilter]);

    useEffect(() => {
        load();
    }, [load]);

    const handleStatusChange = async (
        row: DemoRequestRow,
        newStatus: DemoRequestStatus
    ) => {
        setUpdatingId(row.id);
        setError(null);
        try {
            await updateDemoRequestStatus(row.id, newStatus);
            setItems((prev) =>
                prev.map((r) =>
                    r.id === row.id
                        ? {
                            ...r,
                            status: newStatus,
                            statusLabel:
                                STATUS_OPTIONS.find((s) => s.value === newStatus)
                                    ?.label ?? r.statusLabel,
                        }
                        : r
                )
            );
        } catch (err: any) {
            setError(err?.message || "Failed to update status");
            await load();
        } finally {
            setUpdatingId(null);
        }
    };

    const handlePageChange = (_event: unknown, newPage: number) => {
        setPage(newPage + 1);
    };

    const handleRowsPerPageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(1);
    };

    const exportCsv = () => {
        const headers = [
            "Submitted",
            "School",
            "Contact",
            "Email",
            "Phone",
            "Category",
            "Size",
            "Preferred time",
            "Status",
            "Message",
        ];
        const rows = items.map((r) => [
            r.createdOn ?? "",
            r.schoolName,
            r.contactName,
            r.email,
            r.phone ?? "",
            r.schoolCategoryName,
            r.schoolSize,
            r.preferredTime ?? "",
            r.statusLabel,
            r.message ?? "",
        ]);
        const escape = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
        const csv = [headers, ...rows]
            .map((row) => row.map(escape).join(","))
            .join("\n");

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `demo-requests-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Box
            sx={{
                p: { xs: 2, sm: 3, md: 4 },
                bgcolor: theme.palette.background.default,
                minHeight: "100vh",
            }}
        >
            <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ xs: "flex-start", sm: "center" }}
                spacing={2}
                mb={3}
            >
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700 }}>
                        Demo requests
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Schools that requested a walkthrough. Newest first.
                    </Typography>
                </Box>

                <Stack
                    direction="row"
                    spacing={1}
                    flexWrap="wrap"
                    useFlexGap
                    alignItems="center"
                >
                    <FormControl size="small" sx={{ minWidth: 160 }}>
                        <InputLabel>Status</InputLabel>
                        <Select
                            label="Status"
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(asDemoStatus(e.target.value));
                                setPage(1);
                            }}
                        >
                            <MenuItem value="">All</MenuItem>
                            {STATUS_OPTIONS.map((s) => (
                                <MenuItem key={s.value} value={s.value}>
                                    {s.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={load}
                        disabled={loading}
                    >
                        Refresh
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<DownloadIcon />}
                        onClick={exportCsv}
                        disabled={items.length === 0}
                    >
                        Export CSV
                    </Button>
                </Stack>
            </Stack>

            {error && (
                <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
                    {error}
                </Alert>
            )}

            {loading ? (
                <Box display="flex" justifyContent="center" py={8}>
                    <CircularProgress />
                </Box>
            ) : items.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 6, textAlign: "center" }}>
                    <InfoIcon sx={{ fontSize: 40, color: "text.secondary" }} />
                    <Typography variant="h6" mt={1}>
                        No demo requests yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary" mt={1}>
                        Requests submitted via the public form will appear here.
                    </Typography>
                </Paper>
            ) : (
                <Paper variant="outlined" sx={{ overflow: "hidden" }}>
                    <TableContainer>
                        <Table sx={{ minWidth: 800, bgcolor: "background.default" }} size="medium">
                            <TableHead>
                                <TableRow
                                    sx={{
                                        "& th": {
                                            fontWeight: 600,
                                            bgcolor: "background.default",
                                            color: "text.secondary",
                                        },
                                    }}
                                >
                                    <TableCell>Submitted</TableCell>
                                    <TableCell>School</TableCell>
                                    <TableCell>Contact</TableCell>
                                    <TableCell>Category / Size</TableCell>
                                    <TableCell>Preferred time</TableCell>
                                    <TableCell>Status</TableCell>
                                    <TableCell>Message</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {items.map((r) => (
                                    <TableRow key={r.id} hover>
                                        <TableCell sx={{ whiteSpace: "nowrap", color: "text.secondary" }}>
                                            {formatDate(r.createdOn)}
                                        </TableCell>

                                        <TableCell sx={{ color: "text.primary" }}>
                                            <Typography variant="body2" fontWeight={600}>
                                                {r.schoolName}
                                            </Typography>
                                        </TableCell>

                                        <TableCell>
                                            <Typography variant="body2">
                                                {r.contactName}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                                display="block"
                                            >
                                                <a href={`mailto:${r.email}`}>{r.email}</a>
                                            </Typography>
                                            {r.phone && (
                                                <Typography
                                                    variant="caption"
                                                    color="text.secondary"
                                                    display="block"
                                                >
                                                    {r.phone}
                                                </Typography>
                                            )}
                                        </TableCell>

                                        <TableCell>
                                            <Typography variant="body2">
                                                {r.schoolCategoryName}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {r.schoolSize}
                                            </Typography>
                                        </TableCell>

                                        <TableCell>{r.preferredTime || "—"}</TableCell>

                                        <TableCell>
                                            <Select
                                                size="small"
                                                value={r.status}
                                                onChange={(e) =>
                                                    handleStatusChange(
                                                        r,
                                                        toDemoStatus(e.target.value)
                                                    )
                                                }
                                                disabled={updatingId === r.id}
                                                sx={{ minWidth: 150 }}
                                            >
                                                {STATUS_OPTIONS.map((s) => (
                                                    <MenuItem key={s.value} value={s.value}>
                                                        {s.label}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                            {updatingId === r.id && (
                                                <Typography
                                                    variant="caption"
                                                    color="text.secondary"
                                                    display="block"
                                                    mt={0.5}
                                                >
                                                    Saving…
                                                </Typography>
                                            )}
                                        </TableCell>

                                        <TableCell sx={{ maxWidth: 320 }}>
                                            <Tooltip title={r.message || ""} placement="top-start">
                                                <Typography
                                                    variant="body2"
                                                    color="text.secondary"
                                                    sx={{
                                                        display: "-webkit-box",
                                                        WebkitLineClamp: 2,
                                                        WebkitBoxOrient: "vertical",
                                                        overflow: "hidden",
                                                        textOverflow: "ellipsis",
                                                    }}
                                                >
                                                    {r.message || "—"}
                                                </Typography>
                                            </Tooltip>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    <TablePagination
                        component="div"
                        count={totalCount}
                        page={Math.max(page - 1, 0)}
                        onPageChange={handlePageChange}
                        rowsPerPage={rowsPerPage}
                        onRowsPerPageChange={handleRowsPerPageChange}
                        rowsPerPageOptions={[10, 25, 50, 100]}
                        sx={{ bgcolor: "background.default", color: "text.secondary" }}
                    />
                </Paper>
            )}
        </Box>
    );
}