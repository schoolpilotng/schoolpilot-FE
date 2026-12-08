// RequestDemoPage.tsx
import React, { useState } from "react";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    FormControl,
    FormHelperText,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import {
    submitDemoRequest,
    SCHOOL_CATEGORY_OPTIONS,
    SchoolCategory,
} from "../../api/demoRequestService";

interface FormState {
    schoolName: string;
    contactName: string;
    email: string;
    phone: string;
    schoolCategory: SchoolCategory | "";
    schoolSize: string;
    preferredTime: string;
    message: string;
}

const initialForm: FormState = {
    schoolName: "",
    contactName: "",
    email: "",
    phone: "",
    schoolCategory: "",
    schoolSize: "",
    preferredTime: "",
    message: "",
};

const SCHOOL_SIZES = [
    "Under 200 students",
    "200 – 500 students",
    "500 – 1,000 students",
    "Over 1,000 students",
];

const PREFERRED_TIMES = [
    "Weekday morning",
    "Weekday afternoon",
    "Weekday evening",
    "Saturday morning",
    "Flexible",
];

export default function RequestDemoPage() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const [form, setForm] = useState<FormState>(initialForm);
    const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

    const update =
        (field: keyof FormState) =>
            (value: string | number) => {
                setForm((f) => ({ ...f, [field]: value as any }));
                setErrors((e) => ({ ...e, [field]: undefined }));
            };

    const validate = (): boolean => {
        const next: Partial<Record<keyof FormState, string>> = {};
        if (!form.schoolName.trim()) next.schoolName = "School name is required";
        if (!form.contactName.trim()) next.contactName = "Your name is required";
        if (!form.email.trim()) next.email = "Email is required";
        else if (!/^[^\s@]+@([^\s@]+\.)+[^\s@]+$/.test(form.email))
            next.email = "Please enter a valid email address";
        if (form.schoolCategory === "")
            next.schoolCategory = "Please select a school category";
        if (!form.schoolSize) next.schoolSize = "Please select a school size";
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setResult(null);
        if (!validate()) return;

        setSubmitting(true);
        try {
            const res = await submitDemoRequest({
                schoolName: form.schoolName.trim(),
                contactName: form.contactName.trim(),
                email: form.email.trim(),
                phone: form.phone.trim() || undefined,
                schoolCategory: form.schoolCategory as SchoolCategory,
                schoolSize: form.schoolSize,
                preferredTime: form.preferredTime || undefined,
                message: form.message.trim() || undefined,
            });

            setResult({
                ok: true,
                message:
                    res.message ||
                    "Thanks — your request has been received. We'll be in touch within one business day.",
            });
            setForm(initialForm);
            setErrors({});
        } catch (err: any) {
            setResult({
                ok: false,
                message: err?.message || "Failed to submit. Please try again.",
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Box
            sx={{
                minHeight: "100vh",
                bgcolor: theme.palette.background.default,
                px: { xs: 2, sm: 3, md: 4 },
                py: { xs: 4, sm: 6, md: 8 },
            }}
        >
            <Box sx={{ maxWidth: 1100, mx: "auto" }}>
                <Box
                    sx={{
                        display: "grid",
                        gap: { xs: 4, md: 6 },
                        gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                        alignItems: "start",
                    }}
                >
                    <Box>
                        <Typography
                            variant="overline"
                            sx={{ color: "text.secondary", fontWeight: 600 }}
                        >
                            Request a demo
                        </Typography>
                        <Typography
                            variant={isMobile ? "h4" : "h3"}
                            sx={{ fontWeight: 800, mt: 1 }}
                        >
                            See schoolPilot with your own school in mind.
                        </Typography>
                        <Typography variant="body1" color="text.secondary" sx={{ mt: 2 }}>
                            A 30-minute walkthrough of the platform — records, attendance,
                            results, and parent communication. We'll answer whatever you throw
                            at us.
                        </Typography>

                        <Stack spacing={1.5} sx={{ mt: 3 }}>
                            {[
                                "No slide deck. We show the product.",
                                "Q&A is part of every call.",
                                "No commitment. No follow-up pressure.",
                            ].map((line) => (
                                <Box key={line} sx={{ display: "flex", gap: 1.5 }}>
                                    <Box
                                        sx={{
                                            mt: 1,
                                            width: 6,
                                            height: 6,
                                            borderRadius: "50%",
                                            bgcolor: "primary.main",
                                            flexShrink: 0,
                                        }}
                                    />
                                    <Typography variant="body2" color="text.secondary">
                                        {line}
                                    </Typography>
                                </Box>
                            ))}
                        </Stack>
                    </Box>

                    <Box
                        component="form"
                        onSubmit={handleSubmit}
                        noValidate
                        sx={{
                            border: `1px solid ${theme.palette.divider}`,
                            borderRadius: 3,
                            p: { xs: 3, sm: 4 },
                            bgcolor: theme.palette.background.default,
                        }}
                    >
                        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                            Book a demo
                        </Typography>

                        <Stack spacing={2.5}>
                            <TextField
                                label="School name"
                                value={form.schoolName}
                                onChange={(e) => update("schoolName")(e.target.value)}
                                error={!!errors.schoolName}
                                helperText={errors.schoolName}
                                required
                                fullWidth
                            />
                            <TextField
                                label="Your name"
                                value={form.contactName}
                                onChange={(e) => update("contactName")(e.target.value)}
                                error={!!errors.contactName}
                                helperText={errors.contactName}
                                required
                                fullWidth
                            />
                            <TextField
                                label="Email address"
                                type="email"
                                value={form.email}
                                onChange={(e) => update("email")(e.target.value)}
                                error={!!errors.email}
                                helperText={errors.email}
                                required
                                fullWidth
                            />
                            <TextField
                                label="Phone (optional)"
                                value={form.phone}
                                onChange={(e) => update("phone")(e.target.value)}
                                fullWidth
                            />

                            <FormControl fullWidth error={!!errors.schoolCategory}>
                                <InputLabel>School category</InputLabel>
                                <Select
                                    label="School category"
                                    value={form.schoolCategory}
                                    onChange={(e) =>
                                        update("schoolCategory")(e.target.value as number)
                                    }
                                >
                                    {SCHOOL_CATEGORY_OPTIONS.map((opt) => (
                                        <MenuItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </MenuItem>
                                    ))}
                                </Select>
                                {errors.schoolCategory && (
                                    <FormHelperText>{errors.schoolCategory}</FormHelperText>
                                )}
                            </FormControl>

                            <FormControl fullWidth error={!!errors.schoolSize}>
                                <InputLabel>School size</InputLabel>
                                <Select
                                    label="School size"
                                    value={form.schoolSize}
                                    onChange={(e) => update("schoolSize")(e.target.value)}
                                >
                                    {SCHOOL_SIZES.map((s) => (
                                        <MenuItem key={s} value={s}>
                                            {s}
                                        </MenuItem>
                                    ))}
                                </Select>
                                {errors.schoolSize && (
                                    <FormHelperText>{errors.schoolSize}</FormHelperText>
                                )}
                            </FormControl>

                            <FormControl fullWidth>
                                <InputLabel>Preferred time</InputLabel>
                                <Select
                                    label="Preferred time"
                                    value={form.preferredTime}
                                    onChange={(e) => update("preferredTime")(e.target.value)}
                                >
                                    {PREFERRED_TIMES.map((t) => (
                                        <MenuItem key={t} value={t}>
                                            {t}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>

                            <TextField
                                label="What would you like to see? (optional)"
                                value={form.message}
                                onChange={(e) => update("message")(e.target.value)}
                                multiline
                                minRows={3}
                                fullWidth
                                placeholder="Results, attendance, parent communication, fees — whatever's most important to your school."
                            />

                            {result && (
                                <Alert severity={result.ok ? "success" : "error"}>
                                    {result.message}
                                </Alert>
                            )}

                            <Button
                                type="submit"
                                variant="contained"
                                size="large"
                                disabled={submitting}
                                startIcon={
                                    submitting ? (
                                        <CircularProgress size={18} color="inherit" />
                                    ) : null
                                }
                            >
                                {submitting ? "Submitting…" : "Request demo"}
                            </Button>
                        </Stack>
                    </Box>
                </Box>
            </Box>
        </Box>
    );
}