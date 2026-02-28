import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Button,
  Stack,
  PasswordInput,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch<{ token?: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    mode: "uncontrolled",
    initialValues: {
      password: "",
      confirmPassword: "",
    },
    validate: {
      password: (value) =>
        value.length < 8 ? "Password must be at least 8 characters" : null,
      confirmPassword: (value, values) =>
        value !== values.password ? "Passwords do not match" : null,
    },
  });

  if (!token) {
    return (
      <AuthCard title="Invalid Link">
        <Alert color="red">
          This password reset link is invalid or has expired. Please request a
          new one.
        </Alert>
      </AuthCard>
    );
  }

  const handleSubmit = async (values: {
    password: string;
    confirmPassword: string;
  }) => {
    try {
      await authClient.resetPassword({
        newPassword: values.password,
        token,
      });
      navigate({ to: "/login" });
    } catch {
      setError("Failed to reset password. The link may have expired.");
    }
  };

  return (
    <AuthCard title="Set New Password" subtitle="Enter your new password">
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <PasswordInput
            label="New Password"
            placeholder="At least 8 characters"
            required
            key={form.key("password")}
            {...form.getInputProps("password")}
          />
          <PasswordInput
            label="Confirm Password"
            placeholder="Repeat your password"
            required
            key={form.key("confirmPassword")}
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="md">
            Reset Password
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
