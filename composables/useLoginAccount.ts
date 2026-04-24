import { createGlobalState, StorageSerializers, useLocalStorage } from '@vueuse/core';
import type { LoginAccount } from '~/types/types';

const useSharedLoginAccount = createGlobalState(() => {
    return useLocalStorage<LoginAccount | null>('login', null, {
        serializer: StorageSerializers.object,
    });
});

export default () => useSharedLoginAccount();
