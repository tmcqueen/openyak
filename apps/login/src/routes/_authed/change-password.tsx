import { createFileRoute } from "@tanstack/react-router";
import {
  Button,
  Stack,
  PasswordInput,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

export const Route = createFileRoute("/_authed/change-password")({
  component: ChangePasswordPage,
});

function ChangePasswordPage() {
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    mode: "uncontrolled",
    initialValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
    validate: {
      currentPassword: (value) =>
        value.length < 1 ? "Current password is required" : null,
      newPassword: (value) =>
        value.length < 8 ? "Password must be at least 8 characters" : null,
      confirmPassword: (value, values) =>
        value !== values.newPassword ? "Passwords do not match" : null,
    },
  });

  const handleSubmit = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    setError(null);
    setSuccess(false);

    try {
      await authClient.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setSuccess(true);
      form.reset();
    } catch {
      setError("Failed to change password. Check your current password.");
    }
  };

  return (
    <AuthCard title="Change Password" subtitle="Update your account password">
      {success && (
        <Alert color="green" mb="md">
          Password changed successfully.
        </Alert>
      )}
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <PasswordInput
            label="Current Password"
            placeholder="Your current password"
            required
            key={form.key("currentPassword")}
            {...form.getInputProps("currentPassword")}
          />
          <PasswordInput
            label="New Password"
            placeholder="At least 8 characters"
            required
            key={form.key("newPassword")}
            {...form.getInputProps("newPassword")}
          />
          <PasswordInput
            label="Confirm New Password"
            placeholder="Repeat your new password"
            required
            key={form.key("confirmPassword")}
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="md">
            Change Password
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
