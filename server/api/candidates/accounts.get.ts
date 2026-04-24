import { getCandidateAccountSummaries } from '~/server/db/candidates';

export default defineEventHandler(() => {
    const accounts = getCandidateAccountSummaries();
    return { accounts };
});
