/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/king.json`.
 */
export type King = {
  "address": "DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e",
  "metadata": {
    "name": "king",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "King: trade the leaderboard. Round, seat, tick and prize program on MagicBlock PER."
  },
  "instructions": [
    {
      "name": "claim",
      "discriminator": [
        62,
        198,
        214,
        193,
        213,
        159,
        108,
        210
      ],
      "accounts": [
        {
          "name": "wallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "round"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "walletTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "wallet"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        }
      ]
    },
    {
      "name": "closePermission",
      "docs": [
        "Scrub the plan's private fields and close its permission. Idempotent."
      ],
      "discriminator": [
        17,
        241,
        212,
        43,
        238,
        201,
        203,
        210
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "round",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "plan",
          "writable": true
        },
        {
          "name": "permission",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  101,
                  114,
                  109,
                  105,
                  115,
                  115,
                  105,
                  111,
                  110,
                  58
                ]
              },
              {
                "kind": "account",
                "path": "plan"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                136,
                161,
                10,
                196,
                33,
                152,
                1,
                214,
                246,
                106,
                29,
                60,
                6,
                152,
                192,
                102,
                169,
                175,
                212,
                217,
                180,
                252,
                231,
                71,
                151,
                141,
                209,
                5,
                168,
                212,
                103,
                82
              ]
            }
          }
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        }
      ]
    },
    {
      "name": "createRound",
      "discriminator": [
        229,
        218,
        236,
        169,
        231,
        80,
        134,
        112
      ],
      "accounts": [
        {
          "name": "host",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "config.nextRoundId",
                "account": "config"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "round"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vaultAuthority"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "hostTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "capacity",
          "type": "u8"
        },
        {
          "name": "pool",
          "type": "u64"
        }
      ]
    },
    {
      "name": "delegatePlan",
      "discriminator": [
        117,
        227,
        37,
        246,
        253,
        84,
        91,
        96
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "round",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "bufferPlan",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "plan"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                69,
                122,
                70,
                19,
                104,
                32,
                163,
                214,
                61,
                203,
                113,
                73,
                99,
                73,
                186,
                165,
                89,
                105,
                20,
                161,
                184,
                196,
                56,
                188,
                153,
                93,
                251,
                131,
                209,
                234,
                149
              ]
            }
          }
        },
        {
          "name": "delegationRecordPlan",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "plan"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataPlan",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "plan"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "plan",
          "writable": true
        },
        {
          "name": "ownerProgram",
          "address": "DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        }
      ]
    },
    {
      "name": "delegateRound",
      "docs": [
        "Call after every `delegate_plan`. Round stops being writable on base."
      ],
      "discriminator": [
        4,
        60,
        37,
        224,
        19,
        130,
        106,
        111
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "bufferRound",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "round"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                69,
                122,
                70,
                19,
                104,
                32,
                163,
                214,
                61,
                203,
                113,
                73,
                99,
                73,
                186,
                165,
                89,
                105,
                20,
                161,
                184,
                196,
                56,
                188,
                153,
                93,
                251,
                131,
                209,
                234,
                149
              ]
            }
          }
        },
        {
          "name": "delegationRecordRound",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "round"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataRound",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "round"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "arg",
                "path": "roundId"
              }
            ]
          }
        },
        {
          "name": "ownerProgram",
          "address": "DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "roundId",
          "type": "u64"
        }
      ]
    },
    {
      "name": "initConfig",
      "docs": [
        "Base layer, once per deployment."
      ],
      "discriminator": [
        23,
        235,
        115,
        232,
        168,
        96,
        1,
        231
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "configArgs"
            }
          }
        }
      ]
    },
    {
      "name": "initPermission",
      "docs": [
        "Create the plan's private EphemeralPermission (members: seat wallet + session key).",
        "Idempotent."
      ],
      "discriminator": [
        66,
        14,
        153,
        250,
        187,
        36,
        179,
        236
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "plan",
          "writable": true
        },
        {
          "name": "permission",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  101,
                  114,
                  109,
                  105,
                  115,
                  115,
                  105,
                  111,
                  110,
                  58
                ]
              },
              {
                "kind": "account",
                "path": "plan"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                136,
                161,
                10,
                196,
                33,
                152,
                1,
                214,
                246,
                106,
                29,
                60,
                6,
                152,
                192,
                102,
                169,
                175,
                212,
                217,
                180,
                252,
                231,
                71,
                151,
                141,
                209,
                5,
                168,
                212,
                103,
                82
              ]
            }
          }
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        }
      ]
    },
    {
      "name": "joinRound",
      "discriminator": [
        191,
        222,
        86,
        25,
        234,
        174,
        157,
        249
      ],
      "accounts": [
        {
          "name": "wallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "plan",
          "writable": true
        },
        {
          "name": "sessionKey",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        },
        {
          "name": "sessionKey",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "leaveRound",
      "discriminator": [
        168,
        37,
        79,
        165,
        106,
        1,
        123,
        230
      ],
      "accounts": [
        {
          "name": "wallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "plan",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        }
      ]
    },
    {
      "name": "lockRound",
      "discriminator": [
        68,
        124,
        43,
        230,
        30,
        44,
        248,
        227
      ],
      "accounts": [
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "processUndelegation",
      "discriminator": [
        196,
        28,
        41,
        206,
        48,
        37,
        51,
        167
      ],
      "accounts": [
        {
          "name": "baseAccount",
          "writable": true
        },
        {
          "name": "buffer",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  110,
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  101,
                  45,
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "baseAccount"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                183,
                0,
                225,
                242,
                87,
                58,
                192,
                204,
                6,
                34,
                1,
                52,
                74,
                207,
                151,
                184,
                53,
                6,
                235,
                140,
                229,
                25,
                152,
                204,
                98,
                126,
                24,
                147,
                128,
                167,
                62
              ]
            }
          }
        },
        {
          "name": "payer",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "accountSeeds",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "settleRound",
      "docs": [
        "Commit + undelegate Round and every (scrubbed) SeatPlan back to base.",
        "remaining_accounts: every SeatPlan in seat order (writable)."
      ],
      "discriminator": [
        40,
        101,
        18,
        1,
        31,
        129,
        52,
        77
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "startRound",
      "discriminator": [
        144,
        144,
        43,
        7,
        193,
        42,
        217,
        215
      ],
      "accounts": [
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "submitOpening",
      "discriminator": [
        89,
        152,
        94,
        115,
        167,
        211,
        84,
        138
      ],
      "accounts": [
        {
          "name": "sessionKey",
          "signer": true
        },
        {
          "name": "round",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "plan",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        },
        {
          "name": "side",
          "type": "i8"
        }
      ]
    },
    {
      "name": "submitPlan",
      "docs": [
        "side: -1/0/1, or 2 = keep current side. target: 0 none, else place #target."
      ],
      "discriminator": [
        136,
        185,
        140,
        2,
        95,
        178,
        77,
        2
      ],
      "accounts": [
        {
          "name": "sessionKey",
          "signer": true
        },
        {
          "name": "round",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "plan",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        },
        {
          "name": "boundary",
          "type": "u8"
        },
        {
          "name": "side",
          "type": "i8"
        },
        {
          "name": "target",
          "type": "u8"
        },
        {
          "name": "revision",
          "type": "u32"
        },
        {
          "name": "seenExitGen",
          "type": "u16"
        }
      ]
    },
    {
      "name": "tick",
      "docs": [
        "Keeper-driven state machine. At most one transition per call; no-op returns Ok.",
        "remaining_accounts: every SeatPlan in seat order (writable)."
      ],
      "discriminator": [
        92,
        79,
        44,
        8,
        101,
        80,
        63,
        15
      ],
      "accounts": [
        {
          "name": "keeper",
          "signer": true
        },
        {
          "name": "round",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  117,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "round.roundId",
                "account": "round"
              }
            ]
          }
        },
        {
          "name": "priceFeed"
        }
      ],
      "args": []
    },
    {
      "name": "updateConfig",
      "docs": [
        "Base layer, admin only. Affects rounds created afterwards."
      ],
      "discriminator": [
        29,
        158,
        252,
        191,
        10,
        83,
        219,
        99
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "configArgs"
            }
          }
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "round",
      "discriminator": [
        87,
        127,
        165,
        51,
        73,
        78,
        116,
        174
      ]
    },
    {
      "name": "seatPlan",
      "discriminator": [
        186,
        232,
        145,
        225,
        235,
        129,
        206,
        247
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "wrongPhase",
      "msg": "Round is not in the required phase"
    },
    {
      "code": 6001,
      "name": "invalidSeat",
      "msg": "Seat index out of range or already taken"
    },
    {
      "code": 6002,
      "name": "alreadySeated",
      "msg": "Wallet already holds a seat in this round"
    },
    {
      "code": 6003,
      "name": "notSessionKey",
      "msg": "Signer is not this seat's session key"
    },
    {
      "code": 6004,
      "name": "missedCutoff",
      "msg": "Plan targets a boundary that is no longer open"
    },
    {
      "code": 6005,
      "name": "staleRevision",
      "msg": "Plan revision is not newer than the accepted one"
    },
    {
      "code": 6006,
      "name": "staleExitGeneration",
      "msg": "Plan was built before the latest automatic exit"
    },
    {
      "code": 6007,
      "name": "finalLock",
      "msg": "Final three seconds are locked"
    },
    {
      "code": 6008,
      "name": "flatNeedsSide",
      "msg": "A rank target needs a Long or Short side"
    },
    {
      "code": 6009,
      "name": "invalidTarget",
      "msg": "Rank target must be a better place than the current one"
    },
    {
      "code": 6010,
      "name": "invalidOpeningSide",
      "msg": "Opening choice must be Long or Short"
    },
    {
      "code": 6011,
      "name": "unauthorizedTick",
      "msg": "Caller is not this round's crank or the configured keeper"
    },
    {
      "code": 6012,
      "name": "wrongFeed",
      "msg": "Price feed account is not the configured SOL/USD feed"
    },
    {
      "code": 6013,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6014,
      "name": "wrongMint",
      "msg": "Prize mint does not match the configuration"
    },
    {
      "code": 6015,
      "name": "nothingToClaim",
      "msg": "Nothing to claim or already claimed"
    },
    {
      "code": 6016,
      "name": "invalidCapacity",
      "msg": "Round capacity must be between 2 and 6"
    },
    {
      "code": 6017,
      "name": "botsNotAllowed",
      "msg": "Bots are not allowed in prize rounds"
    },
    {
      "code": 6018,
      "name": "invalidSide",
      "msg": "Side must be -1, 0, 1 (or 2 = keep, for plans)"
    },
    {
      "code": 6019,
      "name": "roundNotFull",
      "msg": "Round is not full"
    },
    {
      "code": 6020,
      "name": "seatsNotReady",
      "msg": "Not every seat has its permission set up"
    },
    {
      "code": 6021,
      "name": "openingClosed",
      "msg": "Opening choice window has closed"
    },
    {
      "code": 6022,
      "name": "notSeatOwner",
      "msg": "Signer does not own this seat"
    },
    {
      "code": 6023,
      "name": "wrongPlan",
      "msg": "Plan account does not match the round seat"
    },
    {
      "code": 6024,
      "name": "wrongPlanCount",
      "msg": "Wrong number of plan accounts"
    },
    {
      "code": 6025,
      "name": "planNotScrubbed",
      "msg": "Plan still holds private data; close its permission first"
    },
    {
      "code": 6026,
      "name": "unauthorized",
      "msg": "Caller is not the config admin"
    },
    {
      "code": 6027,
      "name": "invalidAccountData",
      "msg": "Account data could not be decoded"
    }
  ],
  "types": [
    {
      "name": "config",
      "docs": [
        "Global settings, base layer, cloned read-only into the ER."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "validator",
            "docs": [
              "TEE validator identity every round delegates to."
            ],
            "type": "pubkey"
          },
          {
            "name": "feed",
            "docs": [
              "Canonical SOL/USD price feed account (MagicBlock Pricing Oracle)."
            ],
            "type": "pubkey"
          },
          {
            "name": "keeper",
            "docs": [
              "Fallback `tick` caller when the Hydra crank is unavailable."
            ],
            "type": "pubkey"
          },
          {
            "name": "prizeMint",
            "docs": [
              "Only prize mint accepted for sponsored rounds (devnet test USDC)."
            ],
            "type": "pubkey"
          },
          {
            "name": "nextRoundId",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "configArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "validator",
            "type": "pubkey"
          },
          {
            "name": "feed",
            "type": "pubkey"
          },
          {
            "name": "keeper",
            "type": "pubkey"
          },
          {
            "name": "prizeMint",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "phase",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "locked"
          },
          {
            "name": "opening"
          },
          {
            "name": "countdown"
          },
          {
            "name": "live"
          },
          {
            "name": "ended"
          },
          {
            "name": "settled"
          },
          {
            "name": "voided"
          }
        ]
      }
    },
    {
      "name": "round",
      "docs": [
        "One match. Public. Delegated to the TEE from lock until settle."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "roundId",
            "type": "u64"
          },
          {
            "name": "rulesVersion",
            "type": "u16"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "phase",
            "type": {
              "defined": {
                "name": "phase"
              }
            }
          },
          {
            "name": "voidReason",
            "type": {
              "defined": {
                "name": "voidReason"
              }
            }
          },
          {
            "name": "host",
            "type": "pubkey"
          },
          {
            "name": "sponsor",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "pool",
            "type": "u64"
          },
          {
            "name": "capacity",
            "type": "u8"
          },
          {
            "name": "seatCount",
            "type": "u8"
          },
          {
            "name": "allowBots",
            "type": "bool"
          },
          {
            "name": "feed",
            "type": "pubkey"
          },
          {
            "name": "crank",
            "docs": [
              "Hydra crank allowed to call `tick` (set by `open_round`)."
            ],
            "type": "pubkey"
          },
          {
            "name": "keeper",
            "docs": [
              "Keeper allowed to call `tick` (copied from Config.keeper at create)."
            ],
            "type": "pubkey"
          },
          {
            "name": "seatsReady",
            "docs": [
              "Seats whose EphemeralPermission exists on the ER."
            ],
            "type": "u8"
          },
          {
            "name": "openingDeadline",
            "type": "i64"
          },
          {
            "name": "countdownEnd",
            "type": "i64"
          },
          {
            "name": "t0",
            "docs": [
              "Unix seconds of M0."
            ],
            "type": "i64"
          },
          {
            "name": "mark",
            "docs": [
              "Last applied mark (0 = only the anchor)."
            ],
            "type": "u8"
          },
          {
            "name": "lastPublishTime",
            "type": "i64"
          },
          {
            "name": "lastGoodSample",
            "type": "i64"
          },
          {
            "name": "anchorTicks",
            "type": "i64"
          },
          {
            "name": "lastTicks",
            "type": "i64"
          },
          {
            "name": "moved",
            "type": "bool"
          },
          {
            "name": "tape",
            "docs": [
              "Price ticks relative to the anchor, index = mark. Public replay tape."
            ],
            "type": {
              "array": [
                "i32",
                91
              ]
            }
          },
          {
            "name": "seats",
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "seat"
                  }
                },
                6
              ]
            }
          },
          {
            "name": "winnersMask",
            "docs": [
              "Bit i set = seat i shares the final championship."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "seat",
      "docs": [
        "Public per-seat state. `side` is current exposure (revealed once it takes effect)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "wallet",
            "type": "pubkey"
          },
          {
            "name": "sessionKey",
            "type": "pubkey"
          },
          {
            "name": "occupied",
            "type": "bool"
          },
          {
            "name": "isBot",
            "type": "bool"
          },
          {
            "name": "side",
            "docs": [
              "-1 Short, 0 Flat, +1 Long."
            ],
            "type": "i8"
          },
          {
            "name": "score",
            "docs": [
              "Cumulative virtual P&L in ticks."
            ],
            "type": "i64"
          },
          {
            "name": "weight",
            "docs": [
              "Time-weight units (60 / tied-leaders per qualifying mark)."
            ],
            "type": "u32"
          },
          {
            "name": "bankMark",
            "docs": [
              "Mark of the most recent automatic bank, 0 if none."
            ],
            "type": "u8"
          },
          {
            "name": "exitGen",
            "docs": [
              "Incremented on every automatic exit; plans must reference the current value."
            ],
            "type": "u16"
          },
          {
            "name": "award",
            "type": "u64"
          },
          {
            "name": "claimed",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "seatPlan",
      "docs": [
        "Private next instruction for one seat. ER-only ephemeral account with an",
        "EphemeralPermission whose members are the seat wallet and session key.",
        "Never written to Round, never logged, never committed."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "round",
            "type": "pubkey"
          },
          {
            "name": "seat",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "openingSide",
            "docs": [
              "0 = not chosen yet, else -1 / +1."
            ],
            "type": "i8"
          },
          {
            "name": "nextBoundary",
            "docs": [
              "Boundary mark this plan applies to; 0 = no plan."
            ],
            "type": "u8"
          },
          {
            "name": "hasSide",
            "type": "bool"
          },
          {
            "name": "nextSide",
            "type": "i8"
          },
          {
            "name": "nextTarget",
            "docs": [
              "Rank target attached to the next window; 0 = none."
            ],
            "type": "u8"
          },
          {
            "name": "revision",
            "type": "u32"
          },
          {
            "name": "armedTarget",
            "docs": [
              "Active rank order for the current window; 0 = none."
            ],
            "type": "u8"
          },
          {
            "name": "armedUntil",
            "docs": [
              "Last mark (inclusive) the armed order may fire on."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "voidReason",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "none"
          },
          {
            "name": "hostCancelled"
          },
          {
            "name": "missingOpening"
          },
          {
            "name": "noOpeningPrice"
          },
          {
            "name": "feedStale"
          },
          {
            "name": "flatMarket"
          }
        ]
      }
    }
  ]
};
