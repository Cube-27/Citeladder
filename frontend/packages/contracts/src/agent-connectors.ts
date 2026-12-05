import { z } from 'zod';

export const agentConnectorConnectionSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('not_connected') }),
  z.object({
    status: z.enum(['connected', 'needs_reauth']),
    connected_at: z.string(),
    read_tools: z.number().int().nonnegative(),
  }),
]);

export const agentConnectorSchema = z.object({
  id: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  connection: agentConnectorConnectionSchema,
});

export const agentConnectorListSchema = z.object({ items: z.array(agentConnectorSchema) });

export type AgentConnector = z.infer<typeof agentConnectorSchema>;
