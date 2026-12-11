import React, { useEffect, useState } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    IconButton,
    Button,
    Box,
    CircularProgress,
    Typography,
    Stack,
    Tooltip,
    Alert,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PrintIcon from "@mui/icons-material/Print";
import DownloadIcon from "@mui/icons-material/Download";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";

interface ReportPreviewDialogProps {
    open: boolean;
    onClose: () => void;
    blob: Blob | null;
    title?: string;
    allowDownload?: boolean;
    fileName?: string;
}

const ReportPreviewDialog: React.FC<ReportPreviewDialogProps> = ({
    open,
    onClose,
    blob,
    title = "Report Preview",
    allowDownload = false,
    fileName = "Report.pdf",
}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const [objectUrl, setObjectUrl] = useState<string | null>(null);

    useEffect(() => {
        if (!open || !blob) {
            setObjectUrl(null);
            return;
        }
        const url = URL.createObjectURL(blob);
        setObjectUrl(url);

        return () => {
            URL.revokeObjectURL(url);
            setObjectUrl(null);
        };
    }, [open, blob]);

    const handlePrint = () => {
        if (!objectUrl) return;
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        iframe.src = objectUrl;
        document.body.appendChild(iframe);

        iframe.onload = () => {
            setTimeout(() => {
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
                const cleanup = () => {
                    window.removeEventListener("focus", cleanup);
                    setTimeout(() => {
                        document.body.removeChild(iframe);
                    }, 500);
                };
                window.addEventListener("focus", cleanup);
            }, 300);
        };
    };

    const handleDownload = () => {
        if (!objectUrl) return;
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = fileName;
        a.click();
    };

    const handleOpenInNewTab = () => {
        if (!objectUrl) return;
        // On mobile, opening in a new tab lets the native PDF viewer take over.
        // _blank + noopener avoids popup blockers and is what mobile browsers
        // use to route to their system PDF viewer.
        const win = window.open(objectUrl, "_blank", "noopener,noreferrer");
        if (!win) {
            // Popup blocked — fall back to download
            handleDownload();
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullScreen={isMobile}
            maxWidth="lg"
            fullWidth
            PaperProps={{
                sx: {
                    height: isMobile ? "100%" : "92vh",
                    borderRadius: isMobile ? 0 : 2,
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                },
            }}
        >
            <DialogTitle
                sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderBottom: `1px solid ${theme.palette.divider}`,
                    py: 1.5,
                    px: 2,
                    backgroundColor: theme.palette.background.default,
                }}
            >
                <Stack direction="row" spacing={1} alignItems="center">
                    <Typography
                        variant="h6"
                        fontWeight={700}
                        sx={{ fontSize: { xs: "1rem", sm: "1.1rem" } }}
                    >
                        {title}
                    </Typography>
                </Stack>

                <Stack direction="row" spacing={0.5} alignItems="center">
                    <Tooltip title="Open in new tab">
                        <span>
                            <IconButton
                                size="small"
                                onClick={handleOpenInNewTab}
                                disabled={!objectUrl}
                            >
                                <OpenInNewIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>

                    <Tooltip title="Print">
                        <span>
                            <IconButton
                                size="small"
                                onClick={handlePrint}
                                disabled={!objectUrl}
                            >
                                <PrintIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>

                    {allowDownload && (
                        <Tooltip title="Download">
                            <span>
                                <IconButton
                                    size="small"
                                    onClick={handleDownload}
                                    disabled={!objectUrl}
                                >
                                    <DownloadIcon fontSize="small" />
                                </IconButton>
                            </span>
                        </Tooltip>
                    )}

                    <Tooltip title="Close">
                        <IconButton size="small" onClick={onClose}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Stack>
            </DialogTitle>

            <DialogContent
                sx={{
                    flex: 1,
                    p: 0,
                    overflow: "auto",
                    backgroundColor: isMobile
                        ? theme.palette.background.default
                        : "#525659",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                {!objectUrl ? (
                    <Stack alignItems="center" spacing={2}>
                        <CircularProgress
                            color="inherit"
                            sx={{ color: isMobile ? "primary.main" : "#fff" }}
                        />
                        <Typography
                            variant="body2"
                            sx={{ color: isMobile ? "text.secondary" : "#fff" }}
                        >
                            Loading preview…
                        </Typography>
                    </Stack>
                ) : isMobile ? (
                    // ── Mobile fallback: mobile browsers can't render PDFs inline.
                    //    Give the user explicit actions instead of a blank iframe.
                    <Box
                        sx={{
                            p: 3,
                            width: "100%",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 2,
                        }}
                    >
                        <Box
                            sx={{
                                width: 80,
                                height: 80,
                                borderRadius: "50%",
                                bgcolor: `${theme.palette.primary.main}15`,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                    mb: 1,
                                }}
                            >
                                <PictureAsPdfIcon
                                    sx={{
                                        fontSize: 44,
                                        color: theme.palette.primary.main,
                                    }}
                                />
                            </Box>

                            <Typography
                                variant="h6"
                                fontWeight={700}
                                textAlign="center"
                            >
                                {title}
                            </Typography>

                            <Alert severity="info" sx={{ mb: 1 }}>
                                Mobile browsers can't preview PDFs inline. Open
                                the report in your device's PDF viewer, or download
                                it to view later.
                            </Alert>

                            <Button
                                variant="contained"
                                startIcon={<OpenInNewIcon />}
                                onClick={handleOpenInNewTab}
                                fullWidth
                                sx={{ textTransform: "none", fontWeight: 600 }}
                            >
                                Open PDF
                            </Button>

                            <Button
                                variant="outlined"
                                startIcon={<DownloadIcon />}
                                onClick={handleDownload}
                                fullWidth
                                sx={{ textTransform: "none", fontWeight: 600 }}
                            >
                                Download PDF
                            </Button>

                            <Button
                                variant="text"
                                startIcon={<PrintIcon />}
                                onClick={handlePrint}
                                fullWidth
                                sx={{ textTransform: "none" }}
                            >
                                Print
                            </Button>
                        </Box>
                    ) : (
                        // ── Desktop: iframe works perfectly, keep it.
                    <iframe
                        src={objectUrl}
                        title={title}
                        style={{
                            width: "100%",
                            height: "100%",
                            border: "none",
                            display: "block",
                        }}
                            />
                )}
            </DialogContent>

            <DialogActions
                sx={{
                    borderTop: `1px solid ${theme.palette.divider}`,
                    px: 2,
                    py: 1.5,
                    justifyContent: "space-between",
                }}
            >
                <Typography variant="caption" color="text.secondary">
                    {isMobile
                        ? "Use the buttons above to open or download the report."
                        : "Preview only — no file has been downloaded."}
                </Typography>

                <Stack direction="row" spacing={1}>
                    <Button
                        onClick={onClose}
                        sx={{ textTransform: "none", fontWeight: 600 }}
                    >
                        Close
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={<PrintIcon />}
                        onClick={handlePrint}
                        disabled={!objectUrl}
                        sx={{ textTransform: "none", fontWeight: 600 }}
                    >
                        Print
                    </Button>
                </Stack>
            </DialogActions>
        </Dialog>
    );
};

export default ReportPreviewDialog;