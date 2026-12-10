
import { DRAND_CHAIN_HASH } from './commitment.js';

const DRAND_PUBLIC_KEY =
    '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a';

export async function fetchVerifiedDrandRound(round) {

    if (!Number.isSafeInteger(round) || round < 1) {
        throw new Error('Invalid round');
    }

    const {
        HttpCachingChain,
        HttpChainClient,
        fetchBeacon
    } = await import('drand-client');

    const opts = {
        disableBeaconVerification: false,
        noCache: false,
        chainVerificationParams: {
            chainHash: DRAND_CHAIN_HASH,
            publicKey: DRAND_PUBLIC_KEY
        }
    };

    // Browser uses the same-origin Vercel proxy.
    // Backend and CLI contact drand directly.
    const isBrowser = typeof window !== 'undefined';

    const baseUrl = isBrowser
        ? `${window.location.origin}/drand/${DRAND_CHAIN_HASH}`
        : `https://drand.cloudflare.com/${DRAND_CHAIN_HASH}`;

    const chain = new HttpCachingChain(baseUrl, opts);

    const client = new HttpChainClient(chain, opts);

    const b = await fetchBeacon(client, round);

    if (
        b.round !== round ||
        !/^[0-9a-f]{64}$/.test(b.randomness) ||
        !/^[0-9a-f]+$/.test(b.signature)
    ) {
        throw new Error(
            'Malformed or unexpected verified drand response'
        );
    }

    return {
        source: 'DRAND_QUICKNET',
        round: String(b.round),
        valueHex: b.randomness,
        signatureHex: b.signature,
        chainHash: DRAND_CHAIN_HASH
    };
}

export async function verifyBeaconOnline(beacon) {

    if (
        beacon?.source !== 'DRAND_QUICKNET' ||
        beacon.chainHash !== DRAND_CHAIN_HASH ||
        !/^[0-9]+$/.test(beacon.round)
    ) {
        throw new Error('Unsupported beacon');
    }

    const trusted = await fetchVerifiedDrandRound(
        Number(beacon.round)
    );

    if (
        trusted.valueHex !== beacon.valueHex ||
        trusted.signatureHex !== beacon.signatureHex
    ) {
        throw new Error(
            'Beacon does not match BLS-verified drand value'
        );
    }

    return true;
}
