
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const filas = new Map();

const comando = new SlashCommandBuilder()
  .setName("1v1")
  .setDescription("Abre o painel de partidas 1v1 da Zenith");

client.once("ready", async () => {
  console.log(`ZENITH conectado como ${client.user.tag}`);

  const rest = new REST({ version: "10" })
    .setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationCommands(process.env.CLIENT_ID),
    { body: [comando.toJSON()] }
  );

  console.log("Comando /1v1 registrado!");
});

client.on("interactionCreate", async (interaction) => {

  if (interaction.isChatInputCommand()) {
    if (interaction.commandName !== "1v1") return;

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle("⚔️ ZENITH | CENTRAL 1V1")
      .setDescription(
        "Entre na fila para encontrar seu adversário!\n\n" +
        "**Jogadores na fila:** 0/2\n\n" +
        "Quando dois jogadores entrarem, uma sala privada será criada automaticamente."
      )
      .setFooter({ text: "ZENITH ORGANIZATION" });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("zenith_entrar")
        .setLabel("ENTRAR NO 1V1")
        .setEmoji("⚔️")
        .setStyle(ButtonStyle.Primary)
    );

    await interaction.reply({
      embeds: [embed],
      components: [row]
    });
  }

  if (interaction.isButton()) {

    if (interaction.customId === "zenith_entrar") {
      const guildId = interaction.guildId;
      let fila = filas.get(guildId) || [];

      if (fila.some(p => p.id === interaction.user.id)) {
        return interaction.reply({
          content: "Você já está na fila!",
          ephemeral: true
        });
      }

      fila.push(interaction.user);
      filas.set(guildId, fila);

      if (fila.length < 2) {
        await interaction.reply({
          content: "Você entrou na fila da ZENITH! Aguardando adversário.",
          ephemeral: true
        });

        const embed = EmbedBuilder.from(interaction.message.embeds[0])
          .setDescription(
            "Entre na fila para encontrar seu adversário!\n\n" +
            "**Jogadores na fila:** 1/2\n\n" +
            `**Aguardando:** ${fila[0]}\n\n` +
            "Aguardando segundo jogador..."
          );

        await interaction.message.edit({ embeds: [embed] });
        return;
      }

      filas.set(guildId, []);

      const [jogador1, jogador2] = fila;
      const guild = interaction.guild;

      try {
        const permissoes = [
          {
            id: guild.roles.everyone.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          {
            id: jogador1.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory
            ]
          },
          {
            id: jogador2.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory
            ]
          },
          {
            id: client.user.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
              PermissionFlagsBits.ManageChannels
            ]
          }
        ];

        if (process.env.ADMIN_ID) {
          permissoes.push({
            id: process.env.ADMIN_ID,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
              PermissionFlagsBits.ManageChannels
            ]
          });
        }

        const canal = await guild.channels.create({
          name: `zenith-${jogador1.username}-${jogador2.username}`
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "-")
            .slice(0, 90),
          type: ChannelType.GuildText,
          permissionOverwrites: permissoes
        });

        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle("⚔️ ZENITH | SALA 1V1")
          .setDescription(
            `**Jogador 1:** ${jogador1}\n` +
            `**Jogador 2:** ${jogador2}\n\n` +
            "Conversem aqui e combinem o valor da aposta.\n" +
            "Depois, entrem no jogo e disputem a partida.\n\n" +
            "**Após a partida:** enviem o resultado para a administração da Zenith.\n\n" +
            "O prêmio será entregue manualmente pela administração.\n" +
            "Somente a administração pode encerrar esta sala."
          );

        const fechar = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("zenith_fechar")
            .setLabel("ENCERRAR PARTIDA")
            .setEmoji("🔒")
            .setStyle(ButtonStyle.Danger)
        );

        await canal.send({
          content: `${jogador1} ${jogador2}`,
          embeds: [embed],
          components: [fechar]
        });

        await interaction.message.edit({
          embeds: [
            new EmbedBuilder()
              .setColor(0x57F287)
              .setTitle("⚔️ ZENITH | PARTIDA CRIADA")
              .setDescription(
                `${jogador1} e ${jogador2} foram encaminhados para uma sala privada!\n\n` +
                `**Sala:** ${canal}`
              )
          ],
          components: []
        });

        await interaction.reply({
          content: `Partida criada! Entrem em ${canal}`,
          ephemeral: true
        });

      } catch (error) {
        console.error(error);
        filas.set(guildId, []);
        await interaction.reply({
          content: "Não consegui criar a sala. Verifique minhas permissões.",
          ephemeral: true
        });
      }
    }

    if (interaction.customId === "zenith_fechar") {
      const membro = interaction.member;

      const autorizado =
        membro.permissions.has(PermissionFlagsBits.Administrator) ||
        membro.id === process.env.ADMIN_ID;

      if (!autorizado) {
        return interaction.reply({
          content: "Somente a administração da Zenith pode encerrar esta sala.",
          ephemeral: true
        });
      }

      await interaction.reply({
        content: "Sala encerrada pela administração da Zenith."
      });

      await interaction.channel.delete();
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
      
