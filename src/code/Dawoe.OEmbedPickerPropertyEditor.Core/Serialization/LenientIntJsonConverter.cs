// <copyright file="LenientIntJsonConverter.cs" company="Umbraco community">
// Copyright (c) Dave Woestenborghs and contributors. Licensed under the MIT License. See LICENSE in the project root for license information.
// </copyright>

using System;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.Serialization
{
    /// <summary>
    /// Reads an integer from a JSON number or a numeric string. Null, empty and non-numeric values read as 0.
    /// </summary>
    internal sealed class LenientIntJsonConverter : JsonConverter<int>
    {
        /// <inheritdoc />
        public override int Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            switch (reader.TokenType)
            {
                case JsonTokenType.Number:
                    if (reader.TryGetInt32(out var number))
                    {
                        return number;
                    }

                    return reader.TryGetDouble(out var floating) && floating >= int.MinValue && floating <= int.MaxValue
                        ? (int)floating
                        : 0;
                case JsonTokenType.String:
                    var text = reader.GetString();
                    if (int.TryParse(text, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed))
                    {
                        return parsed;
                    }

                    return double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var parsedFloat) && parsedFloat >= int.MinValue && parsedFloat <= int.MaxValue
                        ? (int)parsedFloat
                        : 0;
                default:
                    reader.Skip();
                    return 0;
            }
        }

        /// <inheritdoc />
        public override void Write(Utf8JsonWriter writer, int value, JsonSerializerOptions options) =>
            writer.WriteNumberValue(value);
    }
}
