import { Paper, Stack, Title, Text } from "@mantine/core";
import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  width?: number;
}

export function AuthCard({
  title,
  subtitle,
  children,
  width = 360,
}: AuthCardProps) {
  return (
    <Stack align="center" justify="center" h="100vh" bg="gray.0">
      <Paper shadow="md" p="xl" radius="md" w={width}>
        <Title order={2} ta="center" mb="md">
          {title}
        </Title>
        {subtitle && (
          <Text c="dimmed" size="sm" ta="center" mb="lg">
            {subtitle}
          </Text>
        )}
        {children}
      </Paper>
    </Stack>
  );
}
