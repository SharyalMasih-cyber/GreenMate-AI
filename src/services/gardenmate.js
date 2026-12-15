import { invokeLocalApi } from './localApi';
export async function invokeGardenmate(body) { return invokeLocalApi('gardenmate', body); }
