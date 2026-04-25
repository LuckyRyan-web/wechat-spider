import { getCandidateAccountSummaries } from '~/server/repositories/candidates';

export default defineEventHandler(async () => {
    const accounts = await getCandidateAccountSummaries();
    return { accounts };
});
