import { describe, expect, it } from "vitest";
import { parseClientMessage, parseServerMessage } from "./protocol.ts";

describe("parseClientMessage", () => {
  it("accept a valid join message and clean the name", () => {
    expect(
      parseClientMessage(
        '{"type":"join","room":"abc","name":"  Ada ","color":"#ff0000"}',
      ),
    ).toEqual({
      type: "join",
      room: "abc",
      name: "Ada",
      color: "#ff0000",
    });
  });
  it("do not accept invalid JSON, unknown types, or invented directions", () => {
    expect(parseClientMessage("{oops")).toBeNull();
    expect(parseClientMessage('{"type":"hack"}')).toBeNull();
    expect(
      parseClientMessage('{"type":"turn","direction":"north"}'),
    ).toBeNull();
  });
  it("do not accept invalid room names or empty names", () => {
    expect(
      parseClientMessage(
        '{"type":"join","room":"A B","name":"x","color":"#000000"}',
      ),
    ).toBeNull();
    expect(
      parseClientMessage(
        '{"type":"join","room":"ok","name":"   ","color":"#000000"}',
      ),
    ).toBeNull();
  });
  it("clamp the cursor to [0;1]", () => {
    expect(parseClientMessage('{"type":"cursor","x":0.5,"y":0.25}')).toEqual({
      type: "cursor",
      x: 0.5,
      y: 0.25,
    });
    expect(parseClientMessage('{"type":"cursor","x":2,"y":0}')).toBeNull();
  });
  it("accept a start message with or without localOnly, but only a boolean", () => {
    expect(parseClientMessage('{"type":"start","levelFile":"a.json"}')).toEqual(
      { type: "start", levelFile: "a.json" },
    );
    expect(
      parseClientMessage(
        '{"type":"start","levelFile":"a.json","localOnly":true}',
      ),
    ).toEqual({
      type: "start",
      levelFile: "a.json",
      localOnly: true,
    });
    expect(
      parseClientMessage(
        '{"type":"start","levelFile":"a.json","localOnly":"oui"}',
      ),
    ).toBeNull();
  });
  it("accept server bots only as bounded integers", () => {
    expect(
      parseClientMessage(
        '{"type":"start","levelFile":"a.json","bots":{"count":2,"depth":3}}',
      ),
    ).toEqual({
      type: "start",
      levelFile: "a.json",
      bots: { count: 2, depth: 3 },
    });
    for (const bots of [
      '{"count":99,"depth":3}',
      '{"count":1,"depth":40}',
      '{"count":1.5,"depth":2}',
      '"two"',
    ]) {
      expect(
        parseClientMessage(
          `{"type":"start","levelFile":"a.json","bots":${bots}}`,
        ),
      ).toBeNull();
    }
  });
});

describe("parseServerMessage", () => {
  it("accept presence and chat", () => {
    expect(
      parseServerMessage(
        '{"type":"presence","players":[{"id":"a","name":"A","color":"#fff","ready":false}]}',
      ),
    ).not.toBeNull();
    expect(
      parseServerMessage(
        '{"type":"chat","line":{"from":"a","name":"A","text":"salut","at":1}}',
      ),
    ).not.toBeNull();
  });
  it("do not accept a state message without players", () => {
    expect(parseServerMessage('{"type":"state","state":{}}')).toBeNull();
  });
});
