import { createFileRoute } from "@tanstack/react-router";
import { Button, Stack, TextInput, Anchor, Alert } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { authClient } from "../lib/auth-client";
import { AuthCard } from "../components/AuthCard";

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);

  const form = useForm({
    mode: "uncontrolled",
    initialValues: { email: "" },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
    },
  });

  const handleSubmit = async (values: { email: string }) => {
    try {
      await authClient.forgetPassword({
        email: values.email,
        redirectTo: "/reset-password",
      });
    } catch {
      // Intentionally swallow error: always show success to prevent email enumeration
    }
    setSent(true);
  };

  return (
    <AuthCard title="Forgot Password" subtitle="We'll send you a reset link">
      {sent ? (
        <Stack>
          <Alert color="green">
            If an account exists with that email, you'll receive a password
            reset link shortly.
          </Alert>
          <Anchor component="a" href="/login" size="sm" ta="center">
            Back to login
          </Anchor>
        </Stack>
      ) : (
        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack>
            <TextInput
              label="Email"
              placeholder="your@email.com"
              required
              key={form.key("email")}
              {...form.getInputProps("email")}
            />
            <Button type="submit" fullWidth mt="md">
              Send Reset Link
            </Button>
            <Anchor component="a" href="/login" size="sm" ta="center">
              Back to login
            </Anchor>
          </Stack>
        </form>
      )}
    </AuthCard>
  );
}
