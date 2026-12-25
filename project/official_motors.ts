// ELECFREAKS pxt-TPBot 2.0.7, V1 protocol subset; MIT.
// Upstream pinned in reference/tpbot-official/provenance.json.
// Adaptation: local buffer per request, rounded/clamped signed inputs.
// Standard TPBot ONLY, not TPBot Edu/Pro. One frame commands both wheels.
namespace tpBot {
    export function motors(lspeed: number = 50, rspeed: number = 50): void {
        lspeed = Math.round(Math.max(-100, Math.min(100, lspeed)));
        rspeed = Math.round(Math.max(-100, Math.min(100, rspeed)));
        let buf = pins.createBuffer(4);
        buf[0] = 0x01;
        buf[1] = Math.abs(lspeed);
        buf[2] = Math.abs(rspeed);
        buf[3] = (lspeed < 0 ? 1 : 0) | (rspeed < 0 ? 2 : 0);
        pins.i2cWriteBuffer(0x10, buf);
    }
}
