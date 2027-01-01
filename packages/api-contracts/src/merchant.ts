import {z} from 'zod/v3';

// New writes accept only opaque, device-assigned IDs. Historic labels remain readable.
export const PrivateMerchant=z.string().regex(/^local:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
export const Merchant=z.union([PrivateMerchant,z.string().max(32).regex(/^[A-Za-z][A-Za-z'+&-]*(?: [A-Za-z'+&-]+){0,3}$/)]);
