import { invokeLocalApi } from './localApi';
export async function generateGardenImage(payload) { return invokeLocalApi('garden-image-designer', payload); }
